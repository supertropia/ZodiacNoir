import { prisma, safeQuery } from "@/lib/prisma";
import { viewDayKeyDaysAgo } from "@/lib/views";
import { TRAFFIC_SOURCES, sourceLabel } from "@/lib/traffic-sources";

/**
 * Historial de visitas por día y por origen (TikTok, Instagram, YouTube…) para /admin/historial.
 * Usa las visitas que el sitio ya guarda día por día (tabla PageView), así que el gráfico cubre todo el tiempo
 * que lleva registrando, no solo desde hoy.
 */

export type SourceDay = {
  day: string;
  /** Visitas (entradas al sitio) del día, todas las fuentes juntas. */
  total: number;
  /** Visitas del día separadas por fuente. */
  bySource: Record<string, number>;
};

export type SourceLegendItem = { key: string; label: string; color: string; total: number };

export type SourceHistory = {
  days: SourceDay[];
  /** Las fuentes que tuvieron visitas en el período, de la que más trajo a la que menos. */
  legend: SourceLegendItem[];
  total: number;
};

/** Colores por fuente: TikTok negro, Instagram rosa, YouTube rojo y lo desconocido en gris. */
export const SOURCE_COLORS: Record<string, string> = {
  tiktok: "#111111",
  instagram: "#E1306C",
  youtube: "#DC2626",
  facebook: "#1877F2",
  x: "#4B5563",
  threads: "#7C3AED",
  whatsapp: "#16A34A",
  telegram: "#0EA5E9",
  pinterest: "#BE123C",
  reddit: "#EA580C",
  linkedin: "#0A66C2",
  newsletter: "#D97706",
  busqueda: "#0D9488",
  directo: "#9CA3AF",
  otros: "#6B7280",
};

export function colorForSource(key: string): string {
  return SOURCE_COLORS[key] ?? "#6B7280";
}

/** Arma el historial a partir de filas ya sumadas por día y fuente (función pura: se puede probar sin base de datos). */
export function buildSourceHistory(
  rows: { day: string; source: string; entries: number }[],
  daysBack: number,
  now: Date = new Date()
): SourceHistory {
  const byDay = new Map<string, Record<string, number>>();
  const totals = new Map<string, number>();
  const window = new Set<string>();
  for (let ago = daysBack - 1; ago >= 0; ago--) window.add(viewDayKeyDaysAgo(ago, now));
  for (const row of rows) {
    if (!window.has(row.day)) continue;
    const current = byDay.get(row.day) ?? {};
    current[row.source] = (current[row.source] ?? 0) + row.entries;
    byDay.set(row.day, current);
    totals.set(row.source, (totals.get(row.source) ?? 0) + row.entries);
  }

  const days: SourceDay[] = [];
  for (let ago = daysBack - 1; ago >= 0; ago--) {
    const day = viewDayKeyDaysAgo(ago, now);
    const bySource = byDay.get(day) ?? {};
    days.push({ day, bySource, total: Object.values(bySource).reduce((sum, n) => sum + n, 0) });
  }

  const order = new Map(TRAFFIC_SOURCES.map((source, index) => [source.key, index]));
  const legend = Array.from(totals.entries())
    .filter(([, total]) => total > 0)
    .sort((a, b) => b[1] - a[1] || (order.get(a[0]) ?? 99) - (order.get(b[0]) ?? 99))
    .map(([key, total]) => ({ key, label: sourceLabel(key), color: colorForSource(key), total }));

  return { days, legend, total: legend.reduce((sum, item) => sum + item.total, 0) };
}

/** Lee las visitas de los últimos `daysBack` días (horario de Argentina) y arma el historial por origen. */
export async function getSourceHistory(daysBack: number, now: Date = new Date()): Promise<SourceHistory> {
  const from = viewDayKeyDaysAgo(daysBack - 1, now);
  const grouped = await safeQuery(() =>
    prisma.pageView.groupBy({
      by: ["day", "source"],
      where: { day: { gte: from } },
      _sum: { entries: true },
    })
  );
  const rows = grouped.map((row) => ({ day: row.day, source: row.source, entries: row._sum.entries ?? 0 }));
  return buildSourceHistory(rows, daysBack, now);
}
