import { recordStoreView, getStoreViewStats } from "@/lib/store-views";
import { TRAFFIC_SOURCES, sourceLabel } from "@/lib/traffic-sources";
import type { ArticleViewStats } from "@/lib/views";

/**
 * Contador de clics en los botones de la portada y de los artículos que no son de pago
 * («Ver la Guía», «Quiero mi guía», «Recibir el newsletter», etc.). Usa la misma tabla que los clics de compra
 * (StoreView): un número por botón, por fuente y por día, sin IP ni datos personales.
 *
 * Cada clic se guarda como "cta:<botón>:<fuente>", donde la fuente es la que ya detecta el sitio
 * (YouTube, Instagram, newsletter, directo…).
 */
export const CTA_LABELS = {
  "hero-guia": "Portada · «Ver la Guía Astrológica 2027» (arriba)",
  "hero-newsletter": "Portada · «Recibir el newsletter gratis» (arriba)",
  "guia-quiero": "Portada · «Quiero mi guía»",
  "productos-todos": "Portada · «Ver todos los productos»",
  "newsletter-enviar": "Formularios de suscripción (botón de enviar)",
  "blog-producto": "Portada · invitación debajo de un artículo del blog",
  "siguiente-paso-guia": "Artículos · «Siguiente paso» → producto",
} as const;

export type CtaName = keyof typeof CTA_LABELS;

export function isCtaName(value: unknown): value is CtaName {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(CTA_LABELS, value);
}

const PREFIX = "cta:";

export async function recordCtaClick(cta: CtaName, source: string): Promise<void> {
  await recordStoreView(`${PREFIX}${cta}:${source}`);
}

const EMPTY: ArticleViewStats = { total: 0, last7: 0, last30: 0 };

function add(a: ArticleViewStats, b: ArticleViewStats): ArticleViewStats {
  return { total: a.total + b.total, last7: a.last7 + b.last7, last30: a.last30 + b.last30 };
}

export type CtaReportRow = {
  cta: CtaName;
  label: string;
  stats: ArticleViewStats;
  bySource: { source: string; label: string; stats: ArticleViewStats }[];
};

/** Números para el panel de estadísticas (en cero si todavía no hay datos). */
export async function getCtaReport(): Promise<CtaReportRow[]> {
  const all = await getStoreViewStats();
  const knownSources = new Set(TRAFFIC_SOURCES.map((s) => s.key));
  return (Object.keys(CTA_LABELS) as CtaName[]).map((cta) => {
    let stats = EMPTY;
    const bySource: CtaReportRow["bySource"] = [];
    Array.from(all.entries()).forEach(([target, value]) => {
      if (!target.startsWith(`${PREFIX}${cta}:`)) return;
      const source = target.slice(`${PREFIX}${cta}:`.length);
      stats = add(stats, value);
      bySource.push({ source, label: knownSources.has(source) ? sourceLabel(source) : source, stats: value });
    });
    bySource.sort((a, b) => b.stats.total - a.stats.total);
    return { cta, label: CTA_LABELS[cta], stats, bySource };
  });
}
