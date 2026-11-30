// Tabla maestra de precios (Admin › Precios): tipos y cuentas que usan tanto el servidor como la página.
// No toca la base de datos, así que se puede importar desde los componentes.
//
// Todos los precios están en dólares (USD). Los descuentos se calculan con la misma cuenta que usa el cobro
// (discountedUsd), por eso lo que se ve en la tabla es lo que se cobra.

import { discountedUsd } from "@/lib/discount-math";

export type PriceRowKind = "product" | "reading" | "plan";

/** Una fila de la tabla: un producto, un diseño, una lectura o una membresía. */
export type PriceRow = {
  /** Identificador único de la fila, por ejemplo "product:abc123". */
  key: string;
  kind: PriceRowKind;
  id: string;
  /** Bloque grande de la tabla: «E-books», «Imprimibles», «Lecturas», «Membresías». */
  section: string;
  /** Subcategoría dentro del bloque (por ejemplo «Calendarios»), o null. */
  group: string | null;
  title: string;
  /** Es un diseño de una colección. */
  isDesign: boolean;
  /** Es una colección: no se compra, se compran sus diseños. */
  isCollection: boolean;
  published: boolean;
  /** Precio de lista guardado, en USD. null = no tiene precio en dólares. */
  priceUsd: number | null;
  /** Se puede cambiar el precio desde la tabla. */
  editable: boolean;
  /** Por qué no se puede cambiar (se muestra en la fila). */
  note: string | null;
  /** Descuento propio del producto (o de su colección), vigente hoy. 0 = no tiene. */
  discountPct: number;
  discountName: string | null;
  /** Descuento del evento del calendario encendido hoy, según la categoría. 0 = no tiene. */
  promoPct: number;
  promoName: string | null;
  /** Las campañas y promos aplican a esta fila (solo PDF descargables con precio en USD). */
  campaignEligible: boolean;
  /** La gift card se puede usar en esta fila (PDF descargables y lecturas). */
  giftEligible: boolean;
  /** Intervalo de la membresía («mes», «año»), solo para las membresías. */
  interval: string | null;
  /** Precios de Amazon que están cargados en el producto (solo informativos). */
  amazonKindle: string | null;
  amazonPaperback: string | null;
  /** Dirección pública para compartir (por ejemplo /tienda/mi-producto). */
  path: string;
};

export type PriceMaster = {
  rows: PriceRow[];
  /** Porcentaje de gift card que se muestra en la columna «Con gift card». */
  giftPct: number;
  /** Evento del calendario que está encendido hoy (para el aviso de arriba), o null. */
  activeEventName: string | null;
};

/** Clave del ajuste que guarda el porcentaje de la gift card. */
export const GIFT_PCT_KEY = "price_master_gift_pct";
export const DEFAULT_GIFT_PCT = 10;

/** Precio más alto que se acepta desde la tabla (evita un cero de más por error). */
export const MAX_PRICE_USD = 5000;

export type PriceCells = {
  list: number | null;
  withDiscount: number | null;
  withPromo: number | null;
  withGift: number | null;
};

/** Las cuatro columnas de precio de una fila, dado el precio de lista que se quiere mirar. */
export function priceCells(row: PriceRow, listUsd: number | null, giftPct: number): PriceCells {
  if (listUsd === null || listUsd <= 0) return { list: null, withDiscount: null, withPromo: null, withGift: null };
  return {
    list: listUsd,
    withDiscount: row.campaignEligible && row.discountPct > 0 ? discountedUsd(listUsd, row.discountPct) : null,
    withPromo: row.campaignEligible && row.promoPct > 0 ? discountedUsd(listUsd, row.promoPct) : null,
    withGift: row.giftEligible && giftPct > 0 ? discountedUsd(listUsd, giftPct) : null,
  };
}

/** Convierte lo que escribes en la casilla ("9,99" o "9.99") en un número, o null si no sirve. */
export function parsePriceInput(value: string): number | null {
  const n = Number(value.trim().replace(",", "."));
  if (!Number.isFinite(n) || n <= 0 || n > MAX_PRICE_USD) return null;
  return Math.round(n * 100) / 100;
}
