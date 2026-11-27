// Banner de la parte de arriba de la tienda (por ejemplo, el de Black Friday o Navidad).
//
// Se guarda como un solo texto JSON en la tabla de ajustes del sitio (SiteSetting), igual que la novedad de
// la portada. Por eso se puede cambiar cuando quieras desde el panel, sin tocar la base de datos.

import { prisma, safeQuery } from "@/lib/prisma";
import { parseOptionalUrl } from "@/lib/media";

import {
  BANNER_LIMITS,
  EMPTY_BANNER,
  type StoreBanner,
  type StoreBannerContent,
} from "@/lib/store-banner-shared";

export { BANNER_LIMITS, EMPTY_BANNER, type StoreBanner, type StoreBannerContent };

const KEY = "store_banner";

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function parseStored(raw: string | null | undefined): StoreBanner {
  if (!raw) return { ...EMPTY_BANNER };
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    return {
      enabled: data.enabled === true,
      imageUrl: asText(data.imageUrl),
      mobileImageUrl: asText(data.mobileImageUrl),
      alt: asText(data.alt),
      linkUrl: asText(data.linkUrl),
    };
  } catch {
    return { ...EMPTY_BANNER };
  }
}

async function store(value: StoreBanner): Promise<void> {
  const json = JSON.stringify(value);
  await prisma.siteSetting.upsert({
    where: { key: KEY },
    update: { value: json },
    create: { key: KEY, value: json },
  });
}

/** Lo que ve el panel: siempre devuelve el banner (visible u oculto). */
export async function getStoreBanner(): Promise<StoreBanner> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: KEY } }));
    return parseStored(row?.value);
  } catch {
    return { ...EMPTY_BANNER };
  }
}

/** Lo que ve el público: el banner solo si está activado y tiene imagen. Ante cualquier duda, null. */
export async function getPublicStoreBanner(): Promise<StoreBanner | null> {
  const current = await getStoreBanner();
  if (!current.enabled || !current.imageUrl.trim()) return null;
  return current;
}

type Result = { ok: true } | { ok: false; error: string };

/** El enlace puede ser una dirección completa (https://…) o una ruta propia del sitio (/tienda/…). */
function parseLink(value: unknown): { ok: true; url: string } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, url: "" };
  if (typeof value !== "string") return { ok: false };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, url: "" };
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return { ok: true, url: trimmed.slice(0, BANNER_LIMITS.link) };
  const parsed = parseOptionalUrl(trimmed);
  return parsed.ok && parsed.url ? { ok: true, url: parsed.url.slice(0, BANNER_LIMITS.link) } : { ok: false };
}

/** Guarda la imagen, el texto alternativo y el enlace del banner sin cambiar si está visible u oculto. */
export async function saveStoreBannerContent(input: unknown): Promise<Result> {
  if (!input || typeof input !== "object") return { ok: false, error: "No llegaron los datos del banner." };
  const body = input as Record<string, unknown>;

  const image = parseOptionalUrl(body.imageUrl);
  if (!image.ok) return { ok: false, error: "La dirección de la imagen no es válida." };
  const mobile = parseOptionalUrl(body.mobileImageUrl);
  if (!mobile.ok) return { ok: false, error: "La dirección de la imagen para celular no es válida." };
  const link = parseLink(body.linkUrl);
  if (!link.ok) return { ok: false, error: "El enlace del banner no es válido. Escribe una dirección completa (https://…) o una ruta como /tienda." };

  const current = await getStoreBanner();
  // Un banner sin imagen no se puede mostrar: si se la quita, se oculta solo.
  const hasImage = Boolean(image.url);
  await store({
    enabled: hasImage ? current.enabled : false,
    imageUrl: image.url ?? "",
    mobileImageUrl: mobile.url ?? "",
    alt: asText(body.alt).trim().slice(0, BANNER_LIMITS.alt),
    linkUrl: link.url,
  });
  return { ok: true };
}

/** Muestra u oculta el banner sin tocar su contenido. Para mostrarlo tiene que tener imagen. */
export async function setStoreBannerEnabled(enabled: boolean): Promise<Result> {
  const current = await getStoreBanner();
  if (enabled && !current.imageUrl.trim()) {
    return { ok: false, error: "Sube una imagen y guarda los cambios antes de mostrar el banner." };
  }
  await store({ ...current, enabled });
  return { ok: true };
}
