import { prisma, safeQuery } from "@/lib/prisma";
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
  "ver-por-dentro": "Ficha de producto · «Ver cómo es por dentro» (abre la muestra gratis)",
} as const;

export type CtaName = keyof typeof CTA_LABELS;

export function isCtaName(value: unknown): value is CtaName {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(CTA_LABELS, value);
}

/**
 * Botones de las lecturas, uno por servicio: se guardan como "lectura-<tipo>:<identificador del servicio>"
 * (por ejemplo "lectura-pagar:carta-natal"). El identificador tiene que ser de un servicio que exista.
 * - pedir: tocó el botón de la tarjeta («Pedir…») y se abrió el formulario
 * - ejemplo: tocó «Ver informe de ejemplo»
 * - carta: tocó «Ver ejemplo de la carta»
 * - pagar: tocó uno de los botones de pago (Mercado Pago, código QR o PayPal), haya completado el pago o no
 */
export const READING_CTA_KINDS = {
  pedir: "Pedir (se abrió el formulario)",
  ejemplo: "Ver informe de ejemplo",
  carta: "Ver ejemplo de la carta",
  pagar: "Tocó pagar",
} as const;

export type ReadingCtaKind = keyof typeof READING_CTA_KINDS;

const READING_CTA_PATTERN = /^lectura-(pedir|ejemplo|carta|pagar):([a-z0-9-]{1,80})$/;

/** Si el nombre es el de un botón de lecturas, devuelve su tipo y el servicio; si no, null. */
export function parseReadingCta(value: unknown): { kind: ReadingCtaKind; slug: string } | null {
  if (typeof value !== "string") return null;
  const match = READING_CTA_PATTERN.exec(value);
  return match ? { kind: match[1] as ReadingCtaKind, slug: match[2] } : null;
}

/** Nombre del botón de lecturas que se cuenta, para guardarlo y para el atributo data-cta. */
export function readingCtaName(kind: ReadingCtaKind, slug: string): string {
  return `lectura-${kind}:${slug}`;
}

const PREFIX = "cta:";

export async function recordCtaClick(cta: string, source: string): Promise<void> {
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

export type ReadingCtaRow = {
  slug: string;
  name: string;
  counts: Record<ReadingCtaKind, ArticleViewStats>;
  /** Pedidos con el pago confirmado (sin contar las pruebas). */
  paid: number;
};

/** Números de los botones de lecturas por servicio, para el panel de estadísticas (en cero si todavía no hay datos). */
export async function getReadingCtaReport(): Promise<ReadingCtaRow[]> {
  const all = await getStoreViewStats();
  try {
    const services = await safeQuery(() =>
      prisma.readingService.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: { slug: true, name: true },
      })
    );
    const paidOrders = await safeQuery(() =>
      prisma.readingOrder.findMany({
        where: { paidAt: { not: null }, isTest: false },
        select: { service: true },
      })
    );
    const paidBy = new Map<string, number>();
    paidOrders.forEach((o: { service: string }) => paidBy.set(o.service, (paidBy.get(o.service) ?? 0) + 1));

    return services.map((service: { slug: string; name: string }) => {
      const counts = {} as Record<ReadingCtaKind, ArticleViewStats>;
      (Object.keys(READING_CTA_KINDS) as ReadingCtaKind[]).forEach((kind) => {
        let stats = EMPTY;
        const prefix = `${PREFIX}${readingCtaName(kind, service.slug)}:`;
        Array.from(all.entries()).forEach(([target, value]) => {
          if (target.startsWith(prefix)) stats = add(stats, value);
        });
        counts[kind] = stats;
      });
      return { slug: service.slug, name: service.name, counts, paid: paidBy.get(service.slug) ?? 0 };
    });
  } catch (error) {
    console.error("No se pudieron leer los clics de las lecturas:", error);
    return [];
  }
}
