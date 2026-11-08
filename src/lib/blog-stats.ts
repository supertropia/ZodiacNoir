import { prisma, safeQuery } from "@/lib/prisma";
import { summarizeViews, viewDayKey, viewDayKeyDaysAgo, type ArticleViewStats } from "@/lib/views";
import { summarizeCountries, type CountryRow, type CountryStat } from "@/lib/countries";
import { sourceLabel } from "@/lib/traffic-sources";

/**
 * Estadísticas del blog entero para el panel de administración.
 *
 * - Vistas de cada artículo (total, 7 y 30 días), por día (90 días) y de hoy: salen de la tabla
 *   ArticleView, la misma que ya usaba el panel.
 * - Fuentes y países de las visitas al blog: salen del contador general del sitio (PageView y
 *   PageViewCountry), tomando solo las páginas del blog. Los dos contadores se registran por separado,
 *   así que los números pueden diferir un poco; sirven para ver proporciones.
 */

export const BLOG_CHART_DAYS = 90;

export type BlogViewsReport = {
  stats: Map<string, ArticleViewStats>;
  daily: { day: string; views: number }[];
  today: number;
};

/** Si la consulta falla, devuelve un informe vacío en vez de romper el panel. */
export async function getBlogViewsReport(now: Date = new Date()): Promise<BlogViewsReport> {
  let rows: { articleId: string; day: string; views: number }[] = [];
  try {
    rows = await safeQuery(() => prisma.articleView.findMany({ select: { articleId: true, day: true, views: true } }));
  } catch (error) {
    console.error("No se pudieron leer las vistas del blog:", error);
  }

  const byDay = new Map<string, number>();
  for (const row of rows) byDay.set(row.day, (byDay.get(row.day) ?? 0) + row.views);

  const daily: BlogViewsReport["daily"] = [];
  for (let i = BLOG_CHART_DAYS - 1; i >= 0; i--) {
    const day = viewDayKeyDaysAgo(i, now);
    daily.push({ day, views: byDay.get(day) ?? 0 });
  }

  return { stats: summarizeViews(rows, now), daily, today: byDay.get(viewDayKey(now)) ?? 0 };
}

/** Cantidad de comentarios visibles en los artículos (0 si la consulta falla). */
export async function countVisibleArticleComments(): Promise<number> {
  try {
    return await safeQuery(() => prisma.articleComment.count({ where: { hidden: false } }));
  } catch (error) {
    console.error("No se pudieron contar los comentarios:", error);
    return 0;
  }
}

// ---------------------------------------------------------------------------
// Fuentes y países de las visitas al blog
// ---------------------------------------------------------------------------

export type BlogRangeKey = "7" | "30" | "todo";

export type BlogSourceStat = { key: string; label: string; views: number; entries: number };

export type BlogBreakdown = {
  views: number;
  entries: number;
  sources: BlogSourceStat[];
  countries: CountryStat[];
  /** Fuente y país que más visitas le traen a cada artículo (por slug). */
  topByArticle: Record<string, { source: string | null; country: string | null }>;
};

export type BlogTraffic = Record<BlogRangeKey, BlogBreakdown>;

type BlogPageRow = { day: string; path: string; source: string; views: number; entries: number };

export function isBlogPath(path: string): boolean {
  return path === "/blog" || path.startsWith("/blog/");
}

function topKey(counts: Map<string, number>): string | null {
  let top: string | null = null;
  let best = 0;
  counts.forEach((count, key) => {
    if (count > best) {
      best = count;
      top = key;
    }
  });
  return top;
}

/** Arma el desglose del blog para un período. Función pura, para poder probarla sin base de datos. */
export function buildBlogBreakdown(pageRows: BlogPageRow[], countryRows: CountryRow[], from: string | null): BlogBreakdown {
  let views = 0;
  let entries = 0;
  const bySource = new Map<string, BlogSourceStat>();
  const sourceByArticle = new Map<string, Map<string, number>>();

  for (const r of pageRows) {
    if (!isBlogPath(r.path) || (from && r.day < from)) continue;
    views += r.views;
    entries += r.entries;
    const s = bySource.get(r.source) ?? { key: r.source, label: sourceLabel(r.source), views: 0, entries: 0 };
    s.views += r.views;
    s.entries += r.entries;
    bySource.set(r.source, s);
    if (r.path.startsWith("/blog/")) {
      const slug = r.path.slice("/blog/".length);
      const counts = sourceByArticle.get(slug) ?? new Map<string, number>();
      counts.set(r.source, (counts.get(r.source) ?? 0) + r.views);
      sourceByArticle.set(slug, counts);
    }
  }

  const countryByArticle = new Map<string, Map<string, number>>();
  for (const r of countryRows) {
    if (!r.path.startsWith("/blog/") || (from && r.day < from)) continue;
    const slug = r.path.slice("/blog/".length);
    const counts = countryByArticle.get(slug) ?? new Map<string, number>();
    counts.set(r.country, (counts.get(r.country) ?? 0) + r.views);
    countryByArticle.set(slug, counts);
  }

  const topByArticle: BlogBreakdown["topByArticle"] = {};
  const slugs = new Set<string>([...Array.from(sourceByArticle.keys()), ...Array.from(countryByArticle.keys())]);
  slugs.forEach((slug) => {
    const source = topKey(sourceByArticle.get(slug) ?? new Map());
    const country = topKey(countryByArticle.get(slug) ?? new Map());
    topByArticle[slug] = { source: source ? sourceLabel(source) : null, country };
  });

  return {
    views,
    entries,
    sources: Array.from(bySource.values()).sort((a, b) => b.views - a.views || b.entries - a.entries),
    countries: summarizeCountries(countryRows, from, isBlogPath),
    topByArticle,
  };
}

const EMPTY_BREAKDOWN: BlogBreakdown = { views: 0, entries: 0, sources: [], countries: [], topByArticle: {} };

/** Fuentes y países de las visitas al blog para 7 días, 30 días y todo el historial. */
export async function getBlogTraffic(now: Date = new Date()): Promise<BlogTraffic> {
  let pageRows: BlogPageRow[] = [];
  let countryRows: CountryRow[] = [];
  try {
    pageRows = await safeQuery(() =>
      prisma.pageView.findMany({
        where: { OR: [{ path: "/blog" }, { path: { startsWith: "/blog/" } }] },
        select: { day: true, path: true, source: true, views: true, entries: true },
      })
    );
  } catch (error) {
    console.error("No se pudieron leer las fuentes del blog:", error);
  }
  try {
    countryRows = await safeQuery(() =>
      prisma.pageViewCountry.findMany({
        where: { OR: [{ path: "/blog" }, { path: { startsWith: "/blog/" } }] },
        select: { day: true, path: true, country: true, views: true, entries: true },
      })
    );
  } catch (error) {
    console.error("No se pudieron leer los países del blog:", error);
  }

  if (pageRows.length === 0 && countryRows.length === 0) {
    return { "7": EMPTY_BREAKDOWN, "30": EMPTY_BREAKDOWN, todo: EMPTY_BREAKDOWN };
  }
  return {
    "7": buildBlogBreakdown(pageRows, countryRows, viewDayKeyDaysAgo(6, now)),
    "30": buildBlogBreakdown(pageRows, countryRows, viewDayKeyDaysAgo(29, now)),
    todo: buildBlogBreakdown(pageRows, countryRows, null),
  };
}
