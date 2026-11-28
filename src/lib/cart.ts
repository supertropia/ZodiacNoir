// Carrito de compras (solo servidor): arma el resumen con los precios finales de cada producto.
//
// Es la ÚNICA cuenta que se usa tanto para mostrar el carrito como para cobrar: lo que la persona ve es lo que se cobra.
// Orden de los descuentos (igual que en la ficha de cada producto y que en el cobro de un producto suelto):
//   campaña (Black Friday, Navidad…) + descuento de miembro + código de descuento (si hay), sumados y con tope de 90 %.
// Los descuentos valen solo para los PDF descargables de la tienda.

import { prisma, safeQuery } from "@/lib/prisma";
import { getMemberDiscounts } from "@/lib/member-discount";
import { cleanDiscountPct, combineDiscountPct, discountedUsd } from "@/lib/discount-math";
import { loadLiveDiscounts, pickLiveDiscount, type LiveDiscount } from "@/lib/campaign-discount";
import { eventPctForProduct, loadActiveEvent, type ActiveEvent } from "@/lib/campaign-event";
import { getUsdArsQuote, usdToArs, type FxQuote } from "@/lib/exchange-rate";
import { cleanCartIds, type CartLineView, type CartSummaryView } from "@/lib/cart-shared";

type ProductRow = Awaited<ReturnType<typeof prisma.product.findMany>>[number];
type ParentRow = { id: string; discountId: string | null; categoryId: string | null; kind: string };

/** Descuento de campaña que le toca hoy a un producto: el propio (o el de su colección) y, si no, el del evento encendido. */
function campaignFor(
  product: ProductRow,
  parent: ParentRow | undefined,
  live: Map<string, LiveDiscount>,
  event: ActiveEvent | null
): CartLineView["campaign"] {
  const own = pickLiveDiscount(live, product.discountId, parent?.discountId ?? null);
  if (own) return { name: own.name, pct: own.pct, endsAt: own.endsAt };
  if (!event) return null;
  const pct = eventPctForProduct(event, {
    categoryId: product.categoryId ?? parent?.categoryId ?? null,
    kind: product.categoryId || !parent ? product.kind : parent.kind,
  });
  return pct > 0 ? { name: event.name, pct, endsAt: event.endsAt } : null;
}

export type ResolvedCart = { summary: CartSummaryView; quote: FxQuote | null };

/**
 * Resumen del carrito para esta persona. `codePct` es el porcentaje de un código ya comprobado (el cobro lo vuelve a
 * comprobar por su cuenta; acá solo sirve para mostrar el total). Nunca lanza error por un producto que falte.
 */
export async function resolveCart(ids: string[], opts: { email: string | null; codePct?: number }): Promise<ResolvedCart> {
  const cleanIds = cleanCartIds(ids);
  const codePct = cleanDiscountPct(opts.codePct ?? 0);

  const products = cleanIds.length
    ? await safeQuery(() => prisma.product.findMany({ where: { id: { in: cleanIds } } }))
    : [];
  const byId = new Map(products.map((p) => [p.id, p]));

  const parentIds = Array.from(new Set(products.map((p) => p.parentId).filter((v): v is string => Boolean(v))));
  const parents: ParentRow[] = parentIds.length
    ? await safeQuery(() =>
        prisma.product.findMany({
          where: { id: { in: parentIds } },
          select: { id: true, discountId: true, categoryId: true, kind: true },
        })
      )
    : [];
  const parentById = new Map(parents.map((p) => [p.id, p]));

  const ownedRows =
    opts.email && cleanIds.length
      ? await safeQuery(() =>
          prisma.purchase.findMany({
            where: { email: opts.email as string, productId: { in: cleanIds }, status: "paid" },
            select: { productId: true },
          })
        )
      : [];
  const owned = new Set(ownedRows.map((r) => r.productId));

  const [live, event, member, quote] = await Promise.all([
    loadLiveDiscounts(),
    loadActiveEvent(),
    getMemberDiscounts(opts.email),
    getUsdArsQuote(),
  ]);

  const lines: CartLineView[] = cleanIds.map((id) => {
    const p = byId.get(id);
    if (!p) {
      return {
        id,
        slug: "",
        title: "Producto que ya no está disponible",
        coverImage: null,
        status: "unavailable" as const,
        listUsd: 0,
        campaign: null,
        memberPct: 0,
        codePct: 0,
        totalPct: 0,
        unitUsd: 0,
        unitArs: null,
      };
    }
    const listUsd = p.priceUsd && p.priceUsd > 0 ? p.priceUsd : 0;
    const purchasable = p.published && !p.isCollection && listUsd > 0;
    const base = { id: p.id, slug: p.slug, title: p.title, coverImage: p.coverImage, listUsd };

    if (!purchasable) {
      return { ...base, status: "unavailable" as const, campaign: null, memberPct: 0, codePct: 0, totalPct: 0, unitUsd: listUsd, unitArs: null };
    }
    if (owned.has(p.id)) {
      return { ...base, status: "owned" as const, campaign: null, memberPct: 0, codePct: 0, totalPct: 0, unitUsd: listUsd, unitArs: null };
    }

    const campaign = campaignFor(p, p.parentId ? parentById.get(p.parentId) : undefined, live, event);
    const memberPct = member.isMember ? member.storePct : 0;
    const totalPct = combineDiscountPct(combineDiscountPct(campaign?.pct ?? 0, memberPct), codePct);
    const unitUsd = discountedUsd(listUsd, totalPct);
    return {
      ...base,
      status: "ok" as const,
      campaign,
      memberPct,
      codePct,
      totalPct,
      unitUsd,
      unitArs: quote ? usdToArs(unitUsd, quote.rate) : null,
    };
  });

  const payable = lines.filter((l) => l.status === "ok");
  const totalUsd = Math.round(payable.reduce((sum, l) => sum + l.unitUsd, 0) * 100) / 100;
  const listUsd = Math.round(payable.reduce((sum, l) => sum + l.listUsd, 0) * 100) / 100;
  const allArs = payable.length > 0 && payable.every((l) => l.unitArs !== null);
  const totalArs = allArs ? payable.reduce((sum, l) => sum + (l.unitArs ?? 0), 0) : null;

  return {
    summary: { lines, listUsd, totalUsd, totalArs, payableCount: payable.length, serverNow: Date.now() },
    quote,
  };
}
