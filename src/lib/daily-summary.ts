import { prisma, safeQuery } from "@/lib/prisma";
import { viewDayKey, viewDayKeyDaysAgo } from "@/lib/views";

/**
 * Resumen diario de novedades para la ventanita del panel.
 *
 * Una tarea automática (ver vercel.json y /api/cron/daily-summary) corre una vez al día, a las 0:00 de Argentina,
 * cuenta lo que pasó el día anterior y guarda el resultado ya resumido en la tabla de ajustes (SiteSetting).
 * Al abrir el panel NO se vuelve a consultar nada pesado: solo se leen dos filas chiquitas.
 *
 * Claves en SiteSetting:
 * - "daily-summary": los últimos días resumidos (JSON, del más viejo al más nuevo).
 * - "daily-summary-seen": el último día que ya viste (AAAA-MM-DD). Lo nuevo es lo posterior a ese día.
 * - "daily-summary-hist:AAAA-MM": el HISTORIAL. Cada día resumido también se guarda aquí, en una fila por mes, y
 *   no se borra. La ventanita sigue leyendo solo los últimos días; el historial se lee en /admin/historial.
 */

export const SUMMARY_KEY = "daily-summary";
export const SEEN_KEY = "daily-summary-seen";
export const HISTORY_PREFIX = "daily-summary-hist:";
const KEEP_DAYS = 14;
const CATCH_UP_DAYS = 7;

export type NamedCount = { label: string; count: number };

export type DaySummary = {
  /** Día resumido, AAAA-MM-DD, en horario de Argentina. */
  day: string;
  generatedAt: string;
  sales: { cartOrders: number; singlePurchases: number; readings: number; memberships: number; totalUsd: number; items: string[] };
  samples: { count: number; byProduct: NamedCount[] };
  gifts: { count: number; byGift: NamedCount[] };
  newsletter: { newSubscribers: number; unsubscribes: number };
  newUsers: number;
  comments: { onArticles: number; community: number; byArticle: NamedCount[] };
  visits: { total: number; entries: number; topPages: NamedCount[] };
  store: { storeViews: number; topProducts: NamedCount[] };
  buyClicks: { total: number; byMethod: NamedCount[]; byPage: NamedCount[] };
};

const METHOD_LABELS: Record<string, string> = { mercadopago: "Mercado Pago", paypal: "PayPal", amazon: "Amazon" };

/** Principio y fin (UTC) de un día en horario de Argentina (UTC-3 todo el año). */
function dayRange(day: string): { gte: Date; lt: Date } {
  const gte = new Date(`${day}T00:00:00-03:00`);
  return { gte, lt: new Date(gte.getTime() + 24 * 60 * 60 * 1000) };
}

function top(map: Map<string, number>, limit: number): NamedCount[] {
  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

function tally(values: string[], limit: number): NamedCount[] {
  const map = new Map<string, number>();
  for (const value of values) map.set(value, (map.get(value) ?? 0) + 1);
  return top(map, limit);
}

/** Cuenta todo lo que pasó en un día. Son unas pocas consultas cortas, y se hacen una sola vez por día. */
export async function buildDaySummary(day: string): Promise<DaySummary> {
  const range = dayRange(day);
  const created = { createdAt: range };

  const [
    cartOrders,
    singlePurchases,
    readings,
    memberships,
    samples,
    gifts,
    newSubscribers,
    unsubscribes,
    newUsers,
    articleComments,
    communityPosts,
    communityComments,
    pageViews,
    storeViews,
  ] = await Promise.all([
    safeQuery(() => prisma.cartOrder.findMany({ where: { status: "paid", paidAt: range }, select: { totalUsd: true, items: { select: { title: true } } } })),
    safeQuery(() =>
      prisma.purchase.findMany({ where: { status: "paid", cartOrderId: null, ...created }, select: { product: { select: { title: true } } } })
    ),
    safeQuery(() => prisma.readingOrder.findMany({ where: { paidAt: range }, select: { service: true, priceUsd: true } })),
    safeQuery(() => prisma.subscription.count({ where: { status: "active", ...created } })),
    safeQuery(() => prisma.sampleRequest.findMany({ where: created, select: { productTitle: true } })),
    safeQuery(() => prisma.giftSignup.findMany({ where: created, select: { gift: { select: { title: true } } } })),
    safeQuery(() => prisma.subscriber.count({ where: created })),
    safeQuery(() => prisma.subscriber.count({ where: { unsubscribedAt: range } })),
    safeQuery(() => prisma.user.count({ where: created })),
    safeQuery(() => prisma.articleComment.findMany({ where: { hidden: false, ...created }, select: { article: { select: { title: true } } } })),
    safeQuery(() => prisma.communityPost.count({ where: { hidden: false, ...created } })),
    safeQuery(() => prisma.communityComment.count({ where: { hidden: false, ...created } })),
    safeQuery(() => prisma.pageView.findMany({ where: { day }, select: { path: true, views: true, entries: true } })),
    safeQuery(() => prisma.storeView.findMany({ where: { day }, select: { target: true, views: true } })),
  ]);

  // Ventas
  const cartTotal = cartOrders.reduce((sum, order) => sum + order.totalUsd, 0);
  const readingTotal = readings.reduce((sum, reading) => sum + reading.priceUsd, 0);
  const items = [
    ...cartOrders.flatMap((order) => order.items.map((item) => item.title)),
    ...singlePurchases.map((purchase) => purchase.product.title),
    ...readings.map((reading) => (reading.service === "revolucion-solar" ? "Revolución solar" : reading.service === "carta-natal" ? "Carta natal" : "Lectura")),
  ];

  // Visitas por página (se juntan todas las fuentes y campañas de una misma página)
  const pages = new Map<string, number>();
  let visitsTotal = 0;
  let entriesTotal = 0;
  for (const row of pageViews) {
    visitsTotal += row.views;
    entriesTotal += row.entries;
    pages.set(row.path, (pages.get(row.path) ?? 0) + row.views);
  }

  // Tienda y clics de compra (todo vive en StoreView, ver src/lib/buy-clicks.ts)
  let storeVisits = 0;
  const productViews = new Map<string, number>();
  const methodClicks = new Map<string, number>();
  const pageClicks = new Map<string, number>();
  for (const row of storeViews) {
    if (row.target === "tienda") storeVisits += row.views;
    else if (row.target.startsWith("producto:")) productViews.set(row.target.slice("producto:".length), row.views);
    else if (row.target.startsWith("compra:")) methodClicks.set(METHOD_LABELS[row.target.slice("compra:".length)] ?? row.target, row.views);
    else if (row.target.startsWith("compra-en:")) pageClicks.set(row.target.slice("compra-en:".length), row.views);
  }

  // Nombres de los libros más vistos (una sola consulta, con los pocos que hacen falta)
  const topProductIds = top(productViews, 5);
  const productRows = topProductIds.length
    ? await safeQuery(() => prisma.product.findMany({ where: { id: { in: topProductIds.map((p) => p.label) } }, select: { id: true, title: true } }))
    : [];
  const productNames = new Map(productRows.map((p) => [p.id, p.title]));

  return {
    day,
    generatedAt: new Date().toISOString(),
    sales: {
      cartOrders: cartOrders.length,
      singlePurchases: singlePurchases.length,
      readings: readings.length,
      memberships,
      totalUsd: Math.round((cartTotal + readingTotal) * 100) / 100,
      items: tally(items, 8).map((entry) => (entry.count > 1 ? `${entry.label} (×${entry.count})` : entry.label)),
    },
    samples: { count: samples.length, byProduct: tally(samples.map((s) => s.productTitle), 5) },
    gifts: { count: gifts.length, byGift: tally(gifts.map((g) => g.gift.title), 5) },
    newsletter: { newSubscribers, unsubscribes },
    newUsers,
    comments: {
      onArticles: articleComments.length,
      community: communityPosts + communityComments,
      byArticle: tally(articleComments.map((c) => c.article.title), 3),
    },
    visits: { total: visitsTotal, entries: entriesTotal, topPages: top(pages, 5) },
    store: {
      storeViews: storeVisits,
      topProducts: topProductIds.map((p) => ({ label: productNames.get(p.label) ?? "Producto", count: p.count })),
    },
    buyClicks: {
      total: Array.from(methodClicks.values()).reduce((sum, n) => sum + n, 0),
      byMethod: top(methodClicks, 3),
      byPage: top(pageClicks, 3),
    },
  };
}

/** Los resúmenes guardados (del más viejo al más nuevo). Si todavía no hay ninguno, devuelve una lista vacía. */
export async function readSummaries(): Promise<DaySummary[]> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: SUMMARY_KEY } }));
    if (!row) return [];
    const parsed = JSON.parse(row.value) as unknown;
    return Array.isArray(parsed) ? (parsed as DaySummary[]) : [];
  } catch {
    return [];
  }
}

function parseDays(value: string | null | undefined): DaySummary[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? (parsed as DaySummary[]) : [];
  } catch {
    return [];
  }
}

/** Guarda los resúmenes en el historial (una fila por mes). Si un día ya estaba, se reemplaza; nunca se borra nada. */
export async function archiveSummaries(summaries: DaySummary[]): Promise<void> {
  const byMonth = new Map<string, DaySummary[]>();
  for (const summary of summaries) {
    const month = summary.day.slice(0, 7);
    byMonth.set(month, [...(byMonth.get(month) ?? []), summary]);
  }
  for (const [month, list] of Array.from(byMonth.entries())) {
    const key = `${HISTORY_PREFIX}${month}`;
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key } }));
    const merged = new Map<string, DaySummary>();
    for (const day of parseDays(row?.value)) merged.set(day.day, day);
    for (const day of list) merged.set(day.day, day);
    const value = JSON.stringify(Array.from(merged.values()).sort((a, b) => a.day.localeCompare(b.day)));
    await prisma.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
}

/** El historial guardado (los últimos `months` meses), del día más nuevo al más viejo. */
export async function readHistory(months = 12): Promise<DaySummary[]> {
  const rows = await safeQuery(() =>
    prisma.siteSetting.findMany({
      where: { key: { startsWith: HISTORY_PREFIX } },
      orderBy: { key: "desc" },
      take: months,
    })
  );
  return rows
    .flatMap((row) => parseDays(row.value))
    .sort((a, b) => b.day.localeCompare(a.day));
}

export async function readSeenDay(): Promise<string> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: SEEN_KEY } }));
    return row?.value ?? "";
  } catch {
    return "";
  }
}

export async function markSeenUpTo(day: string): Promise<void> {
  await prisma.siteSetting.upsert({ where: { key: SEEN_KEY }, update: { value: day }, create: { key: SEEN_KEY, value: day } });
}

/**
 * Completa los días que falten (hasta los últimos 7, sin contar hoy) y guarda el resultado.
 * Si la tarea estuvo caída un par de días, al volver a correr se ponen al día solos.
 */
export async function refreshDailySummaries(now: Date = new Date()): Promise<{ added: string[]; total: number }> {
  const stored = await readSummaries();
  const have = new Set(stored.map((s) => s.day));
  const added: string[] = [];

  for (let ago = CATCH_UP_DAYS; ago >= 1; ago--) {
    const day = viewDayKeyDaysAgo(ago, now);
    if (have.has(day)) continue;
    stored.push(await buildDaySummary(day));
    added.push(day);
  }

  const today = viewDayKey(now);
  const kept = stored
    .filter((s) => s.day < today)
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(-KEEP_DAYS);

  if (added.length > 0) {
    const value = JSON.stringify(kept);
    await prisma.siteSetting.upsert({ where: { key: SUMMARY_KEY }, update: { value }, create: { key: SUMMARY_KEY, value } });
  }
  // El historial guarda todos los días resumidos (también los 14 que ya estaban, la primera vez). Si falla, la ventanita sigue andando.
  try {
    await archiveSummaries(kept);
  } catch (error) {
    console.error("No se pudo guardar el historial de novedades:", error);
  }
  return { added, total: kept.length };
}

export type Novedades = {
  /** Días todavía no vistos, del más viejo al más nuevo. */
  unseen: DaySummary[];
  /** Hay resúmenes guardados (aunque ya los hayas visto). */
  hasAny: boolean;
  /** Último día resumido, para marcarlo como visto. */
  lastDay: string;
  /** Lecturas pagadas esperando que las entregues (número en vivo, una sola cuenta chica). */
  pendingReadings: number;
};

export async function getNovedades(): Promise<Novedades> {
  const [summaries, seen, pendingReadings] = await Promise.all([
    readSummaries(),
    readSeenDay(),
    safeQuery(() => prisma.readingOrder.count({ where: { status: "paid" } })).catch(() => 0),
  ]);
  return {
    unseen: summaries.filter((s) => s.day > seen),
    hasAny: summaries.length > 0,
    lastDay: summaries.length ? summaries[summaries.length - 1].day : "",
    pendingReadings,
  };
}

/** Los últimos resúmenes aunque ya estén vistos (para el botón «Ver novedades»). */
export async function getRecentSummaries(limit = 3): Promise<DaySummary[]> {
  return (await readSummaries()).slice(-limit);
}
