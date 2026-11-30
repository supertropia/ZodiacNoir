import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { formatUsdAmount, parseUsdInput } from "@/lib/pricing";
import { cleanDiscountPct } from "@/lib/discount-math";
import { GIFT_PCT_KEY, MAX_PRICE_USD } from "@/lib/price-master";

export const dynamic = "force-dynamic";

type Update = { kind: "product" | "reading" | "plan"; id: string; priceUsd: unknown };
type Result = { key: string; ok: boolean; priceUsd?: number; error?: string };

function isUpdate(value: unknown): value is Update {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (v.kind === "product" || v.kind === "reading" || v.kind === "plan") && typeof v.id === "string" && v.id.length > 0 && v.id.length <= 64;
}

/** Guarda el precio de una fila. Devuelve el precio guardado o el motivo por el que no se pudo. */
async function saveOne(update: Update): Promise<Result> {
  const key = `${update.kind}:${update.id}`;
  const usd = parseUsdInput(update.priceUsd);
  if (usd === null) return { key, ok: false, error: "El precio no es un número válido mayor a cero." };
  if (usd > MAX_PRICE_USD) return { key, ok: false, error: `El precio no puede pasar de USD ${MAX_PRICE_USD}.` };

  if (update.kind === "product") {
    const current = await prisma.product.findUnique({ where: { id: update.id } });
    if (!current) return { key, ok: false, error: "No se encontró el producto." };
    if (current.isCollection) return { key, ok: false, error: "Una colección no tiene precio: se cambian los de sus diseños." };
    if (!current.priceUsd) return { key, ok: false, error: "Este producto no tiene precio en dólares. Cárgalo desde Editar." };
    await prisma.product.update({ where: { id: update.id }, data: { priceUsd: usd, priceLabel: formatUsdAmount(usd) } });
    return { key, ok: true, priceUsd: usd };
  }

  if (update.kind === "reading") {
    const current = await prisma.readingService.findUnique({ where: { id: update.id } });
    if (!current) return { key, ok: false, error: "No se encontró la lectura." };
    await prisma.readingService.update({ where: { id: update.id }, data: { priceUsd: usd } });
    return { key, ok: true, priceUsd: usd };
  }

  const plan = await prisma.membershipPlan.findUnique({ where: { id: update.id } });
  if (!plan) return { key, ok: false, error: "No se encontró la membresía." };
  if (!plan.priceUsd) return { key, ok: false, error: "Esta membresía no tiene precio en dólares. Cárgalo desde Editar." };
  await prisma.membershipPlan.update({
    where: { id: update.id },
    data: { priceUsd: usd, priceLabel: plan.interval ? `${formatUsdAmount(usd)} / ${plan.interval}` : formatUsdAmount(usd) },
  });
  return { key, ok: true, priceUsd: usd };
}

// Guarda los precios marcados en la tabla maestra y, si llega, el porcentaje de la gift card.
export async function PATCH(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "No llegaron los datos." }, { status: 400 });
  }
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  const results: Result[] = [];
  if (Array.isArray(b.updates)) {
    if (b.updates.length > 300) return NextResponse.json({ error: "Demasiados cambios de una vez (máximo 300)." }, { status: 400 });
    const seen = new Set<string>();
    for (const item of b.updates) {
      if (!isUpdate(item)) {
        results.push({ key: "desconocido", ok: false, error: "Fila no válida." });
        continue;
      }
      const key = `${item.kind}:${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      try {
        results.push(await saveOne(item));
      } catch (error) {
        console.error("No se pudo guardar el precio de", key, error);
        results.push({ key, ok: false, error: "No se pudo guardar (error del servidor)." });
      }
    }
  }

  let giftPct: number | undefined;
  if (b.giftPct !== undefined) {
    const n = typeof b.giftPct === "number" ? b.giftPct : Number(String(b.giftPct).trim().replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 90) {
      return NextResponse.json({ error: "El porcentaje de la gift card debe estar entre 0 y 90.", results }, { status: 400 });
    }
    giftPct = cleanDiscountPct(n);
    await prisma.siteSetting.upsert({
      where: { key: GIFT_PCT_KEY },
      update: { value: String(giftPct) },
      create: { key: GIFT_PCT_KEY, value: String(giftPct) },
    });
  }

  return NextResponse.json({ results, giftPct });
}
