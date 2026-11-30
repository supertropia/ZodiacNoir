// Tabla maestra de precios (servidor): junta en una sola lista los precios de los productos, las lecturas y
// las membresías, con el descuento, la promo y la gift card que les tocan hoy.
//
// Solo lee la base de datos. Los cambios de precio se guardan en /api/admin/precios.

import type { Product } from "@prisma/client";
import { prisma, safeQuery } from "@/lib/prisma";
import { cleanDiscountPct } from "@/lib/discount-math";
import { loadLiveDiscounts, pickLiveDiscount } from "@/lib/campaign-discount";
import { eventPctForProduct, loadActiveEvent } from "@/lib/campaign-event";
import { buildCategoryTree, ensureDefaultCategories, loadCategoryRows } from "@/lib/store-categories";
import { ensureDefaultReadingServices } from "@/lib/reading-services";
import { DEFAULT_GIFT_PCT, GIFT_PCT_KEY, type PriceMaster, type PriceRow } from "@/lib/price-master";

/** Porcentaje de gift card guardado (10 si nunca se cambió). */
export async function loadGiftPct(): Promise<number> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: GIFT_PCT_KEY } }));
    if (!row) return DEFAULT_GIFT_PCT;
    return cleanDiscountPct(row.value);
  } catch {
    return DEFAULT_GIFT_PCT;
  }
}

export async function loadPriceMaster(): Promise<PriceMaster> {
  await ensureDefaultCategories();
  await ensureDefaultReadingServices();

  const [products, categoryRows, liveDiscounts, event, services, plans, giftPct] = await Promise.all([
    safeQuery(() => prisma.product.findMany({ orderBy: { createdAt: "desc" } })),
    loadCategoryRows(),
    loadLiveDiscounts(),
    loadActiveEvent(),
    safeQuery(() => prisma.readingService.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] })),
    safeQuery(() => prisma.membershipPlan.findMany({ orderBy: { createdAt: "asc" } })),
    loadGiftPct(),
  ]);

  const tree = buildCategoryTree(categoryRows);
  const byId = new Map(products.map((p) => [p.id, p]));

  // categoría → bloque grande y subcategoría
  const placeOf = new Map<string, { section: string; group: string | null }>();
  for (const top of tree) {
    placeOf.set(top.id, { section: top.name, group: null });
    for (const child of top.children) placeOf.set(child.id, { section: top.name, group: child.name });
  }

  const designsByParent = new Map<string, Product[]>();
  for (const p of products) {
    if (!p.parentId) continue;
    const list = designsByParent.get(p.parentId) ?? [];
    list.push(p);
    designsByParent.set(p.parentId, list);
  }
  designsByParent.forEach((list) => list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()));

  const toRow = (p: Product): PriceRow => {
    const parent = p.parentId ? byId.get(p.parentId) ?? null : null;
    const categoryId = p.categoryId ?? parent?.categoryId ?? null;
    const place = (categoryId && placeOf.get(categoryId)) || { section: "Sin categoría", group: null };
    const isCollection = p.isCollection;
    const hasUsd = typeof p.priceUsd === "number" && p.priceUsd > 0;

    // Lo mismo que hace el cobro: manda el descuento propio (o el de la colección); si no hay, el del evento.
    const own = pickLiveDiscount(liveDiscounts, p.discountId, parent?.discountId);
    const kind = p.categoryId || !parent ? p.kind : parent.kind;
    const promoPct = event && !isCollection ? eventPctForProduct(event, { categoryId, kind }) : 0;

    let note: string | null = null;
    if (isCollection) note = "Es una colección: no se compra. Los precios están en sus diseños.";
    else if (!hasUsd) note = "No tiene precio en dólares (por ejemplo, solo se vende en Amazon). Cárgalo desde Editar.";

    const title = p.parentId ? p.variantLabel || p.title : p.title;
    return {
      key: `product:${p.id}`,
      kind: "product",
      id: p.id,
      section: place.section,
      group: place.group,
      title,
      isDesign: Boolean(p.parentId),
      isCollection,
      published: p.published,
      priceUsd: hasUsd ? (p.priceUsd as number) : null,
      editable: !isCollection && hasUsd,
      note,
      discountPct: own ? own.pct : 0,
      discountName: own ? own.name : null,
      promoPct,
      promoName: promoPct > 0 && event ? event.name : null,
      campaignEligible: !isCollection && hasUsd,
      giftEligible: !isCollection && hasUsd,
      interval: null,
      amazonKindle: p.amazonKindlePrice || null,
      amazonPaperback: p.amazonPaperbackPrice || null,
      path: `/tienda/${p.slug}`,
    };
  };

  const rows: PriceRow[] = [];
  const usedIds = new Set<string>();
  const topLevel = products.filter((p) => !p.parentId);

  const pushWithDesigns = (p: Product) => {
    if (usedIds.has(p.id)) return;
    usedIds.add(p.id);
    rows.push(toRow(p));
    for (const design of designsByParent.get(p.id) ?? []) {
      if (usedIds.has(design.id)) continue;
      usedIds.add(design.id);
      rows.push(toRow(design));
    }
  };

  // Bloques de la tienda, en el mismo orden que en el panel de productos: categoría, y dentro su subcategoría.
  for (const top of tree) {
    const ids = [top.id, ...top.children.map((c) => c.id)];
    for (const id of ids) {
      for (const p of topLevel.filter((x) => x.categoryId === id)) pushWithDesigns(p);
    }
  }
  // Productos sin categoría (o con una categoría que ya no existe).
  for (const p of topLevel) pushWithDesigns(p);
  // Diseños sueltos cuya colección ya no existe.
  for (const p of products) {
    if (usedIds.has(p.id)) continue;
    usedIds.add(p.id);
    rows.push(toRow(p));
  }

  for (const s of services) {
    rows.push({
      key: `reading:${s.id}`,
      kind: "reading",
      id: s.id,
      section: "Lecturas",
      group: null,
      title: s.name,
      isDesign: false,
      isCollection: false,
      published: s.published,
      priceUsd: s.priceUsd > 0 ? s.priceUsd : null,
      editable: true,
      note: null,
      discountPct: 0,
      discountName: null,
      promoPct: 0,
      promoName: null,
      campaignEligible: false,
      giftEligible: true,
      interval: null,
      amazonKindle: null,
      amazonPaperback: null,
      path: "/lecturas",
    });
  }

  for (const plan of plans) {
    const hasUsd = typeof plan.priceUsd === "number" && plan.priceUsd > 0;
    rows.push({
      key: `plan:${plan.id}`,
      kind: "plan",
      id: plan.id,
      section: "Membresías",
      group: null,
      title: plan.name,
      isDesign: false,
      isCollection: false,
      published: true,
      priceUsd: hasUsd ? (plan.priceUsd as number) : null,
      editable: hasUsd,
      note: hasUsd ? null : "Este plan no tiene precio en dólares. Cárgalo desde Editar.",
      discountPct: 0,
      discountName: null,
      promoPct: 0,
      promoName: null,
      campaignEligible: false,
      giftEligible: false,
      interval: plan.interval,
      amazonKindle: null,
      amazonPaperback: null,
      path: "/membresia",
    });
  }

  return { rows, giftPct, activeEventName: event ? event.name : null };
}
