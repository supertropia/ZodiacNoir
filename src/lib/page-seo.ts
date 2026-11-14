import type { Metadata } from "next";
import { prisma, safeQuery } from "@/lib/prisma";
import { parseOptionalUrl } from "@/lib/media";
import { normalizeSeoFields } from "@/lib/seo";
import { EMPTY_PAGE_SEO, getSeoPage, type PageSeoStored } from "@/lib/page-seo-shared";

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

export async function getPageSeo(key: string): Promise<PageSeoStored> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: `${PREFIX}${key}` } }));
    return parseStored(row?.value);
  } catch {
    return { ...EMPTY_PAGE_SEO };
  }
}

export async function getAllPageSeo(): Promise<Record<string, PageSeoStored>> {
  const result: Record<string, PageSeoStored> = {};
  try {
    const rows = await safeQuery(() => prisma.siteSetting.findMany({ where: { key: { startsWith: PREFIX } } }));
    for (const row of rows) result[row.key.slice(PREFIX.length)] = parseStored(row.value);
  } catch {
    // Sin base de datos, el panel muestra todo como pendiente.
  }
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
