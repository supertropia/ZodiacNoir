// Servicios de lecturas guardados en la base de datos (se administran desde Admin › Lecturas › Servicios).
// Si todavía no hay ninguno, se cargan los servicios iniciales de src/lib/lecturas.ts.

import type { ReadingService as ReadingServiceRow } from "@prisma/client";
import { prisma, safeQuery } from "@/lib/prisma";
import { parseFaq } from "@/lib/seo";
import {
  DEFAULT_READING_SERVICES,
  isReadingFormType,
  type ReadingService,
} from "@/lib/lecturas";

export function toReadingService(row: ReadingServiceRow): ReadingService {
  return {
    key: row.slug,
    name: row.name,
    eyebrow: row.eyebrow,
    priceUsd: row.priceUsd,
    summary: row.summary,
    description: row.description,
    includes: row.includes,
    idealFor: row.idealFor,
    cta: row.cta || `Pedir ${row.name.toLowerCase()}`,
    formType: isReadingFormType(row.formType) ? row.formType : "natal",
    coverImage: row.coverImage,
    coverImageAlt: row.coverImageAlt,
    sampleImages: row.sampleImages,
    samplePages: row.samplePages,
    faq: parseFaq(row.faq).map((f) => ({ question: f.question, answer: f.answer })),
    pdfNote: row.pdfNote,
    chartPdf: row.chartPdf,
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
    focusKeyword: row.focusKeyword,
    tags: row.tags,
    published: row.published,
    sortOrder: row.sortOrder,
  };
}

/** Carga los servicios iniciales la primera vez (solo si la tabla está vacía). Nunca lanza error. */
export async function ensureDefaultReadingServices(): Promise<void> {
  try {
    const count = await prisma.readingService.count();
    if (count > 0) return;
    await prisma.readingService.createMany({
      data: DEFAULT_READING_SERVICES.map((s, index) => ({
        slug: s.key,
        name: s.name,
        eyebrow: s.eyebrow,
        priceUsd: s.priceUsd,
        summary: s.summary,
        description: s.description,
        includes: s.includes,
        idealFor: s.idealFor,
        cta: s.cta,
        formType: s.formType,
        faq: s.faq,
        published: s.published,
        sortOrder: index,
      })),
      skipDuplicates: true,
    });
  } catch (error) {
    console.error("No se pudieron cargar los servicios iniciales de lecturas:", error);
  }
}

/** Servicios ordenados. Por defecto solo los publicados (los que ve el público). */
export async function loadReadingServices(options: { includeHidden?: boolean } = {}): Promise<ReadingService[]> {
  await ensureDefaultReadingServices();
  const rows = await safeQuery(() =>
    prisma.readingService.findMany({
      where: options.includeHidden ? {} : { published: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    })
  );
  return rows.map(toReadingService);
}

/** Un servicio por su identificador (publicado o no: sirve para pedidos ya hechos). */
export async function findReadingService(key: unknown): Promise<ReadingService | null> {
  if (typeof key !== "string" || !key) return null;
  await ensureDefaultReadingServices();
  const row = await safeQuery(() => prisma.readingService.findUnique({ where: { slug: key } }));
  return row ? toReadingService(row) : null;
}

/** Nombres de todos los servicios (para listados de pedidos y ventas). */
export async function loadServiceNames(): Promise<Map<string, string>> {
  await ensureDefaultReadingServices();
  const rows = await safeQuery(() => prisma.readingService.findMany({ select: { slug: true, name: true } }));
  return new Map(rows.map((r) => [r.slug, r.name]));
}
