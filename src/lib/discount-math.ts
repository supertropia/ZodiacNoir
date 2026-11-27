// Cuentas de los descuentos para miembros. Sin base de datos: se puede usar tanto en el servidor como en
// los componentes de la página.

export type MemberDiscountView = {
  /** Porcentaje de descuento configurado para miembros (0 = no hay descuento). */
  pct: number;
  /** La persona inició sesión. */
  loggedIn: boolean;
  /** La persona tiene una membresía activa (y por eso se le aplica el descuento). */
  isMember: boolean;
};

/** Deja el porcentaje entre 0 y 90, sin decimales. */
export function cleanDiscountPct(value: unknown): number {
  const n = typeof value === "number" ? value : Number(String(value ?? "").trim().replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(90, Math.round(n));
}

/** Precio en USD con el descuento aplicado, redondeado a centavos. */
export function discountedUsd(priceUsd: number, pct: number): number {
  const p = cleanDiscountPct(pct);
  if (p <= 0) return priceUsd;
  return Math.max(0.01, Math.round(priceUsd * (100 - p)) / 100);
}

/** Precio en pesos con el descuento aplicado (para los productos viejos que solo tienen precio en ARS). */
export function discountedArs(priceArs: number, pct: number): number {
  const p = cleanDiscountPct(pct);
  if (p <= 0) return priceArs;
  return Math.max(1, Math.round((priceArs * (100 - p)) / 100));
}

/**
 * Suma el descuento de campaña (Black Friday, Navidad…) y el de miembro en un solo porcentaje.
 * Se suman los porcentajes (30 % + 10 % = 40 %) y nunca pasan del 90 %.
 * Es el porcentaje único que se usa para calcular el precio y que queda anotado en el pedido de PayPal.
 */
export function combineDiscountPct(campaignPct: unknown, memberPct: unknown): number {
  return Math.min(90, cleanDiscountPct(campaignPct) + cleanDiscountPct(memberPct));
}
