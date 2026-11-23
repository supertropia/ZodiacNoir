import { prisma, safeQuery } from "@/lib/prisma";
import { recordStoreView, getStoreViewStats } from "@/lib/store-views";
import { TRAFFIC_SOURCES, sourceLabel } from "@/lib/traffic-sources";
import type { ArticleViewStats } from "@/lib/views";

/**
 * Contador de clics en los botones de compra. Usa la misma tabla de la tienda (StoreView): un número por
 * destino y por día, sin IP ni datos personales, así que no hace falta tocar la base de datos.
 *
 * Cada clic suma en tres destinos:
 * - "compra:<método>": el total por método de pago (Mercado Pago, PayPal o Amazon)
 * - "compra-en:<página>": el total por página donde se hizo el clic (por ejemplo "/tienda/mi-libro")
 * - "compra-fuente:<fuente>": el total por fuente de la visita (YouTube, Instagram, newsletter, directo…)
 *
 * Ojo: es un clic en el botón, no una compra. Las compras reales están en Ventas.
 */
export const BUY_METHODS = {
  mercadopago: "Mercado Pago",
  paypal: "PayPal",
  amazon: "Amazon",
} as const;

export type BuyMethod = keyof typeof BUY_METHODS;

const METHOD_PREFIX = "compra:";
const PAGE_PREFIX = "compra-en:";
const SOURCE_PREFIX = "compra-fuente:";

export function isBuyMethod(value: unknown): value is BuyMethod {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(BUY_METHODS, value);
}

/**
 * Devuelve la página en la que se hizo el clic, solo si es una de las páginas con botones de compra
 * (para que nadie pueda llenar la tabla con direcciones inventadas). Si no, devuelve null.
 */
export async function normalizeBuyPath(raw: unknown): Promise<string | null> {
  if (typeof raw !== "string") return null;
  const path = raw.split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
  if (path === "/lecturas" || path === "/membresia" || path === "/tienda") return path;

  const product = /^\/tienda\/([a-z0-9-]{1,100})$/.exec(path);
  if (product) {
    const exists = await safeQuery(() =>
      prisma.product.findFirst({ where: { slug: product[1] }, select: { id: true } })
    );
    return exists ? path : null;
  }
  return null;
}

export async function recordBuyClick(method: BuyMethod, path: string, source?: string): Promise<void> {
  await recordStoreView(`${METHOD_PREFIX}${method}`);
  await recordStoreView(`${PAGE_PREFIX}${path}`);
  if (source) await recordStoreView(`${SOURCE_PREFIX}${source}`);
}

export type BuyClickReport = {
  total: ArticleViewStats;
  byMethod: { method: BuyMethod; label: string; stats: ArticleViewStats }[];
  byPage: { path: string; stats: ArticleViewStats }[];
  bySource: { source: string; label: string; stats: ArticleViewStats }[];
};

const EMPTY: ArticleViewStats = { total: 0, last7: 0, last30: 0 };

/** Números para el panel de estadísticas (en cero si todavía no hay datos). */
export async function getBuyClickReport(): Promise<BuyClickReport> {
  const all = await getStoreViewStats();
  const byMethod = (Object.keys(BUY_METHODS) as BuyMethod[]).map((method) => ({
    method,
    label: BUY_METHODS[method],
    stats: all.get(`${METHOD_PREFIX}${method}`) ?? EMPTY,
  }));
  const total = byMethod.reduce(
    (sum, m) => ({
      total: sum.total + m.stats.total,
      last7: sum.last7 + m.stats.last7,
      last30: sum.last30 + m.stats.last30,
    }),
    { ...EMPTY }
  );
  const byPage = Array.from(all.entries())
    .filter(([target]) => target.startsWith(PAGE_PREFIX))
    .map(([target, stats]) => ({ path: target.slice(PAGE_PREFIX.length), stats }))
    .sort((a, b) => b.stats.total - a.stats.total)
    .slice(0, 30);
  const knownSources = new Set(TRAFFIC_SOURCES.map((s) => s.key));
  const bySource = Array.from(all.entries())
    .filter(([target]) => target.startsWith(SOURCE_PREFIX))
    .map(([target, stats]) => {
      const source = target.slice(SOURCE_PREFIX.length);
      return { source, label: knownSources.has(source) ? sourceLabel(source) : source, stats };
    })
    .sort((a, b) => b.stats.total - a.stats.total);
  return { total, byMethod, byPage, bySource };
}
