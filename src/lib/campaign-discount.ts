// Descuentos de campaña (Black Friday, Navidad…): se crean en Admin › Descuentos y se asignan a productos.
//
// Todo lo que decide cuánto se cobra pasa por acá, en el servidor. El navegador solo muestra el resultado:
// quien paga nunca puede cambiar el porcentaje.
//
// El descuento afecta únicamente al PDF que se compra en la tienda (Mercado Pago y PayPal). No toca los
// precios de Amazon, las lecturas ni las membresías.

import { prisma, safeQuery } from "./prisma";
import { cleanDiscountPct } from "./discount-math";

/** Un descuento vigente, con lo mínimo que necesita la tienda para mostrarlo y cobrarlo. */
export type LiveDiscount = {
  id: string;
  name: string;
  /** Porcentaje entero entre 1 y 90. */
  pct: number;
  /** Cuándo termina (fecha ISO) o null si no tiene fin programado. */
  endsAt: string | null;
};

type DiscountRow = {
  id: string;
  name: string;
  percent: number;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
};

export type DiscountStatus = "active" | "scheduled" | "expired" | "off";

/** Estado de un descuento en este momento: vigente, programado, vencido o apagado a mano. */
export function discountStatus(d: Pick<DiscountRow, "active" | "startsAt" | "endsAt">, now: Date = new Date()): DiscountStatus {
  if (!d.active) return "off";
  if (d.startsAt && d.startsAt.getTime() > now.getTime()) return "scheduled";
  if (d.endsAt && d.endsAt.getTime() <= now.getTime()) return "expired";
  return "active";
}

/**
 * Todos los descuentos vigentes ahora, por id. Nunca lanza error: si algo falla devuelve un mapa vacío
 * y la tienda se muestra y cobra al precio de lista.
 */
export async function loadLiveDiscounts(now: Date = new Date()): Promise<Map<string, LiveDiscount>> {
  const live = new Map<string, LiveDiscount>();
  try {
    const rows = await safeQuery(() => prisma.discount.findMany());
    for (const row of rows) {
      const pct = cleanDiscountPct(row.percent);
      if (pct <= 0 || discountStatus(row, now) !== "active") continue;
      live.set(row.id, { id: row.id, name: row.name, pct, endsAt: row.endsAt ? row.endsAt.toISOString() : null });
    }
  } catch (error) {
    console.error("No se pudieron cargar los descuentos de campaña:", error);
  }
  return live;
}

/**
 * El descuento que le corresponde a un producto: el suyo o, si es un diseño sin descuento propio,
 * el de su colección. Devuelve null si no tiene ninguno o si el descuento no está vigente.
 */
export function pickLiveDiscount(
  live: Map<string, LiveDiscount>,
  ownDiscountId: string | null | undefined,
  inheritedDiscountId?: string | null
): LiveDiscount | null {
  const id = ownDiscountId || inheritedDiscountId || null;
  return id ? live.get(id) ?? null : null;
}

/**
 * Porcentaje de campaña que se cobra hoy por un producto (0 si no tiene).
 * Es lo que usan Mercado Pago y PayPal al crear el cobro.
 */
export async function getCampaignPctForProduct(product: {
  discountId: string | null;
  parentId: string | null;
}): Promise<number> {
  try {
    let inherited: string | null = null;
    if (!product.discountId && product.parentId) {
      const parent = await safeQuery(() =>
        prisma.product.findUnique({ where: { id: product.parentId! }, select: { discountId: true } })
      );
      inherited = parent?.discountId ?? null;
    }
    const id = product.discountId || inherited;
    if (!id) return 0;
    const row = await safeQuery(() => prisma.discount.findUnique({ where: { id } }));
    if (!row || discountStatus(row) !== "active") return 0;
    return cleanDiscountPct(row.percent);
  } catch (error) {
    console.error("No se pudo calcular el descuento de campaña:", error);
    return 0;
  }
}

/** Valida lo que llega del formulario del panel al crear o editar un descuento. */
export function parseDiscountInput(
  body: unknown
):
  | { ok: true; data: { name: string; percent: number; active: boolean; startsAt: Date | null; endsAt: Date | null } }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "No llegaron los datos del descuento." };
  const b = body as Record<string, unknown>;

  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name) return { ok: false, error: "Ponle un nombre al descuento (por ejemplo, «Black Friday»)." };
  if (name.length > 60) return { ok: false, error: "El nombre puede tener hasta 60 caracteres." };

  const rawPercent = typeof b.percent === "number" ? b.percent : Number(String(b.percent ?? "").trim().replace(",", "."));
  if (!Number.isFinite(rawPercent) || rawPercent < 1 || rawPercent > 90 || Math.round(rawPercent) !== rawPercent) {
    return { ok: false, error: "El porcentaje debe ser un número entero entre 1 y 90." };
  }

  const parseDate = (value: unknown, label: string): { ok: true; date: Date | null } | { ok: false; error: string } => {
    if (value === undefined || value === null || value === "") return { ok: true, date: null };
    if (typeof value !== "string") return { ok: false, error: `La fecha de ${label} no es válida.` };
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return { ok: false, error: `La fecha de ${label} no es válida.` };
    return { ok: true, date };
  };
  const starts = parseDate(b.startsAt, "inicio");
  if (!starts.ok) return starts;
  const ends = parseDate(b.endsAt, "fin");
  if (!ends.ok) return ends;
  if (starts.date && ends.date && ends.date.getTime() <= starts.date.getTime()) {
    return { ok: false, error: "La fecha de fin tiene que ser posterior a la de inicio." };
  }

  return {
    ok: true,
    data: { name, percent: rawPercent, active: b.active !== false, startsAt: starts.date, endsAt: ends.date },
  };
}
