import type { Metadata } from "next";
import { prisma, safeQuery } from "@/lib/prisma";
import { parseOptionalUrl } from "@/lib/media";
import { normalizeSeoFields } from "@/lib/seo";
import { EMPTY_PAGE_SEO, SEO_PAGES, getSeoPage, type PageSeoStored } from "@/lib/page-seo-shared";
import { PAGE_SEO_DEFAULTS } from "@/lib/page-seo-defaults";

// El SEO de cada página se guarda en la tabla de ajustes del sitio (SiteSetting), un registro por página.
// Por eso no hace falta tocar la base de datos para usarlo.
const PREFIX = "page_seo:";

function parseStored(raw: string | null | undefined): PageSeoStored {
  if (!raw) return { ...EMPTY_PAGE_SEO };
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
    return {
      metaTitle: text(data.metaTitle),
      metaDescription: text(data.metaDescription),
      focusKeyword: text(data.focusKeyword),
      tags: Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === "string") : [],
      shareImage: text(data.shareImage),
      shareImageAlt: text(data.shareImageAlt),
    };
  } catch {
    return { ...EMPTY_PAGE_SEO };
  }
}

/**
 * Completa con los textos de partida (src/lib/page-seo-defaults.ts) lo que no se cargó en el panel.
 * Lo guardado en el panel siempre gana; la imagen para compartir no tiene texto de partida.
 */
function withDefaults(key: string, stored: PageSeoStored): PageSeoStored {
  const d = PAGE_SEO_DEFAULTS[key];
  if (!d) return stored;
  return {
    metaTitle: stored.metaTitle ?? d.metaTitle,
    metaDescription: stored.metaDescription ?? d.metaDescription,
    focusKeyword: stored.focusKeyword ?? d.focusKeyword,
    tags: stored.tags.length > 0 ? stored.tags : d.tags,
    shareImage: stored.shareImage,
    shareImageAlt: stored.shareImageAlt,
  };
}

export async function getPageSeo(key: string): Promise<PageSeoStored> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: `${PREFIX}${key}` } }));
    return withDefaults(key, parseStored(row?.value));
  } catch {
    return withDefaults(key, { ...EMPTY_PAGE_SEO });
  }
}

export async function getAllPageSeo(): Promise<Record<string, PageSeoStored>> {
  const saved: Record<string, PageSeoStored> = {};
  try {
    const rows = await safeQuery(() => prisma.siteSetting.findMany({ where: { key: { startsWith: PREFIX } } }));
    for (const row of rows) saved[row.key.slice(PREFIX.length)] = parseStored(row.value);
  } catch {
    // Sin base de datos, se usan solo los textos de partida.
  }
  const result: Record<string, PageSeoStored> = {};
  for (const page of SEO_PAGES) result[page.key] = withDefaults(page.key, saved[page.key] ?? { ...EMPTY_PAGE_SEO });
  return result;
}

/** Valida lo que llega del formulario y lo guarda. */
export async function savePageSeo(
  key: string,
  body: Record<string, unknown>
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!getSeoPage(key)) return { ok: false, error: "Esa página no existe." };

  const checked = normalizeSeoFields({
    metaTitle: body.metaTitle,
    metaDescription: body.metaDescription,
    focusKeyword: body.focusKeyword,
    coverImageAlt: body.shareImageAlt,
    tags: body.tags,
  });
  if (!checked.ok) return checked;

  // La imagen puede ser una dirección completa (https://…) o una ruta propia del sitio (/portada/…).
  const rawImage = typeof body.shareImage === "string" ? body.shareImage.trim() : "";
  let shareImage: string | null = null;
  if (rawImage.startsWith("/")) {
    shareImage = rawImage;
  } else {
    const image = parseOptionalUrl(rawImage);
    if (!image.ok) return { ok: false, error: "La dirección de la imagen para compartir no es válida." };
    shareImage = image.url;
  }

  const value: PageSeoStored = {
    metaTitle: checked.data.metaTitle,
    metaDescription: checked.data.metaDescription,
    focusKeyword: checked.data.focusKeyword,
    tags: checked.data.tags,
    shareImage,
    shareImageAlt: checked.data.coverImageAlt,
  };
  const json = JSON.stringify(value);
  await prisma.siteSetting.upsert({
    where: { key: `${PREFIX}${key}` },
    update: { value: json },
    create: { key: `${PREFIX}${key}`, value: json },
  });
  return { ok: true };
}

/**
 * Datos SEO de una página pública. Parte de los textos que la página ya tenía (`fallback`)
 * y los reemplaza solo en lo que se completó en el panel. Si no hay nada cargado, no cambia nada.
 */
export async function pageMetadata(key: string, fallback: Metadata = {}): Promise<Metadata> {
  const seo = await getPageSeo(key);
  const out: Metadata = { ...fallback };

  if (seo.metaTitle) out.title = { absolute: seo.metaTitle };
  if (seo.metaDescription) out.description = seo.metaDescription;
  if (seo.tags.length > 0) out.keywords = seo.tags;

  const hasShareData = Boolean(seo.metaTitle || seo.metaDescription || seo.shareImage);
  if (hasShareData) {
    const baseOg = (fallback.openGraph ?? {}) as Record<string, unknown>;
    const baseTw = (fallback.twitter ?? {}) as Record<string, unknown>;
    const canonical = typeof fallback.alternates?.canonical === "string" ? fallback.alternates.canonical : undefined;
    const ogTitle = seo.metaTitle ?? (typeof baseOg.title === "string" ? baseOg.title : undefined);
    const ogDescription = seo.metaDescription ?? (typeof baseOg.description === "string" ? baseOg.description : undefined);

    out.openGraph = {
      siteName: "Zodiac Noir",
      locale: "es_LA",
      type: "website",
      ...(canonical ? { url: canonical } : {}),
      ...baseOg,
      ...(ogTitle ? { title: ogTitle } : {}),
      ...(ogDescription ? { description: ogDescription } : {}),
      ...(seo.shareImage ? { images: [{ url: seo.shareImage, alt: seo.shareImageAlt ?? undefined }] } : {}),
    } as Metadata["openGraph"];

    out.twitter = {
      ...baseTw,
      card: seo.shareImage ? "summary_large_image" : (typeof baseTw.card === "string" ? baseTw.card : "summary"),
      ...(ogTitle ? { title: ogTitle } : {}),
      ...(ogDescription ? { description: ogDescription } : {}),
      ...(seo.shareImage ? { images: [seo.shareImage] } : {}),
    } as Metadata["twitter"];
  }

  return out;
}
