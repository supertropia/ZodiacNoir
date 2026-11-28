// Validación de los datos de un servicio de lecturas que llegan desde el panel.

import { parseUsdInput } from "@/lib/pricing";
import { SEO_LIMITS, normalizeSeoFields, parseFaq } from "@/lib/seo";
import { slugify } from "@/lib/slugify";
import { isReadingFormType, type ReadingFormType } from "@/lib/lecturas";

export type ReadingServiceInput = {
  slug: string;
  name: string;
  eyebrow: string;
  priceUsd: number;
  summary: string;
  description: string;
  includes: string[];
  idealFor: string;
  cta: string;
  formType: ReadingFormType;
  coverImage: string | null;
  coverImageAlt: string | null;
  sampleImages: string[];
  samplePages: string[];
  faq: { question: string; answer: string }[];
  pdfNote: string | null;
  chartPdf: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  focusKeyword: string | null;
  tags: string[];
  published: boolean;
};

/**
 * Máximo de preguntas frecuentes por servicio de lecturas. En artículos, signos y productos el máximo
 * sigue siendo el de SEO_LIMITS; aquí es mucho más amplio porque cada lectura necesita explicar más cosas.
 */
export const READING_FAQ_MAX_ITEMS = 60;

const MAX_SAMPLE_IMAGES = 12;
const MAX_SAMPLE_PAGES = 20;

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, max) : "";
}

function urlList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter((v) => /^(https?:\/\/|\/)/.test(v))
    .slice(0, max);
}

export function normalizeReadingServiceInput(
  body: Record<string, unknown>
): { ok: true; data: ReadingServiceInput } | { ok: false; error: string } {
  const name = text(body.name, 120);
  if (!name) return { ok: false, error: "Escribe el nombre del servicio." };

  const slug = slugify(text(body.slug, 80) || name);
  if (!slug) return { ok: false, error: "El identificador del servicio no es válido." };

  const priceUsd = parseUsdInput(body.priceUsd);
  if (!priceUsd) return { ok: false, error: "Escribe un precio en dólares mayor a cero." };

  const summary = text(body.summary, 600);
  if (!summary) return { ok: false, error: "Escribe un resumen corto del servicio." };

  if (!isReadingFormType(body.formType)) return { ok: false, error: "Elige qué datos pide el formulario de este servicio." };

  // Las preguntas frecuentes se validan aquí, con el límite propio de las lecturas; el resto de los campos
  // SEO se valida con la regla común (por eso se le pasa la lista de preguntas vacía).
  const seo = normalizeSeoFields({ ...body, faq: [] });
  if (!seo.ok) return seo;
  const faq = parseFaq(body.faq);
  if (faq.length > READING_FAQ_MAX_ITEMS) {
    return { ok: false, error: `Hay demasiadas preguntas frecuentes (máximo ${READING_FAQ_MAX_ITEMS}).` };
  }
  if (faq.some((f) => f.question.length > SEO_LIMITS.faqQuestionHard || f.answer.length > SEO_LIMITS.faqAnswerHard)) {
    return { ok: false, error: "Alguna pregunta frecuente o su respuesta es demasiado larga." };
  }

  const includes = (Array.isArray(body.includes) ? body.includes : [])
    .map((v) => text(v, 300))
    .filter(Boolean)
    .slice(0, 20);

  const cover = text(body.coverImage, 1000);
  const pdfNote = text(body.pdfNote, 1200);
  const chartPdf = text(body.chartPdf, 1000);

  return {
    ok: true,
    data: {
      slug,
      name,
      eyebrow: text(body.eyebrow, 120),
      priceUsd,
      summary,
      description: text(body.description, 8000),
      includes,
      idealFor: text(body.idealFor, 300),
      cta: text(body.cta, 80),
      formType: body.formType,
      coverImage: /^(https?:\/\/|\/)/.test(cover) ? cover : null,
      coverImageAlt: seo.data.coverImageAlt,
      sampleImages: urlList(body.sampleImages, MAX_SAMPLE_IMAGES),
      samplePages: urlList(body.samplePages, MAX_SAMPLE_PAGES),
      faq,
      pdfNote: pdfNote || null,
      chartPdf: /^(https?:\/\/|\/)/.test(chartPdf) ? chartPdf : null,
      metaTitle: seo.data.metaTitle,
      metaDescription: seo.data.metaDescription,
      focusKeyword: seo.data.focusKeyword,
      tags: seo.data.tags,
      published: body.published !== false,
    },
  };
}
