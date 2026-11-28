// Carrito de compras: partes que no tocan la base de datos (se usan en el servidor y en el navegador).
//
// El carrito guarda solo la lista de productos (sus IDs). Los precios, los descuentos y los totales los calcula
// siempre el servidor (ver cart.ts): lo que llegue desde el navegador nunca decide cuánto se cobra.

/**
 * Quién ve el carrito:
 *  - "public": todo el público (el interruptor de Admin › Visibilidad está abierto).
 *  - "preview": solo la administración (la vista completa «con carrito integrado» para probar).
 *  - "hidden": nadie; la web funciona como siempre, con los botones de compra de cada producto.
 */
export type CartVisibility = "hidden" | "preview" | "public";

/** Clave con la que el carrito se guarda en el navegador. */
export const CART_STORAGE_KEY = "zn-cart-v1";
/** Medio de pago elegido la última vez (se recuerda en este navegador). */
export const CART_PAY_METHOD_KEY = "zn-cart-pay";
/** Máximo de productos distintos en un carrito. */
export const CART_MAX_ITEMS = 30;

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Deja solo IDs válidos, sin repetidos y sin pasarse del máximo. Nunca lanza error. */
export function cleanCartIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  for (const value of input) {
    if (typeof value !== "string" || !ID_RE.test(value) || seen.has(value)) continue;
    seen.add(value);
    if (seen.size >= CART_MAX_ITEMS) break;
  }
  return Array.from(seen);
}

/** Cómo está cada producto del carrito. */
export type CartLineStatus = "ok" | "owned" | "unavailable";

/** Una línea del carrito, tal como se muestra en pantalla. */
export type CartLineView = {
  id: string;
  slug: string;
  title: string;
  coverImage: string | null;
  status: CartLineStatus;
  /** Precio de lista en dólares. */
  listUsd: number;
  /** Descuento de campaña vigente (Black Friday, Navidad…) o null. */
  campaign: { name: string; pct: number; endsAt: string | null } | null;
  /** Descuento de miembro que recibe esta persona (0 si no es miembro). */
  memberPct: number;
  /** Porcentaje de un código de descuento aplicado (0 si no hay). */
  codePct: number;
  /** Porcentaje total que se descuenta de este producto. */
  totalPct: number;
  /** Precio final en dólares. */
  unitUsd: number;
  /** Precio final en pesos al dólar del día (null si no hay cotización). */
  unitArs: number | null;
};

/** Resumen completo del carrito para mostrar. */
export type CartSummaryView = {
  lines: CartLineView[];
  /** Suma de los precios de lista de los productos que se pueden comprar. */
  listUsd: number;
  /** Total a pagar en dólares. */
  totalUsd: number;
  /** Total a pagar en pesos con Mercado Pago (null si no hay cotización). */
  totalArs: number | null;
  /** Cuántos productos se pueden comprar ahora. */
  payableCount: number;
  /** Hora del servidor (milisegundos): sirve para que las cuentas regresivas no dependan del reloj del teléfono. */
  serverNow: number;
};

/** Texto breve del tiempo que falta: "2 d 03:05:09" o "03:05:09". */
export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const hms = [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
  return days > 0 ? `${days} d ${hms}` : hms;
}
