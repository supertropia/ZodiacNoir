import { prisma, safeQuery } from "@/lib/prisma";
import { signs } from "@/data/signs";

// Regalo de bienvenida: un ADELANTO de cada signo de la Guía Astrológica 2027 (sus primeras páginas, no el capítulo completo).
//
// Se carga desde el panel: Admin › Adelantos de la guía (un botón «Subir PDF» por signo). Las direcciones se guardan en
// la base de datos (tabla SiteSetting), así que no hace falta tocar código. Mientras no haya ningún adelanto cargado,
// la portada muestra el newsletter normal y NO promete ningún regalo. Puedes cargar solo algunos signos: el formulario
// ofrecerá únicamente los que tengan archivo.

const KEY_PREFIX = "guia_muestra:";

/** Solo se aceptan direcciones https del almacén de archivos del sitio (Vercel Blob). */
export function isValidMuestraUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

export function muestraKey(slug: string): string {
  return `${KEY_PREFIX}${slug}`;
}

/** Direcciones cargadas, por signo (solo las válidas). Si la base falla, devuelve vacío: ante la duda no se ofrece el regalo. */
export async function getGuiaMuestraUrls(): Promise<Record<string, string>> {
  try {
    const rows: { key: string; value: string }[] = await safeQuery(() => prisma.siteSetting.findMany({ where: { key: { startsWith: KEY_PREFIX } } }));
    const result: Record<string, string> = {};
    for (const row of rows) {
      const slug = row.key.slice(KEY_PREFIX.length);
      if (signs.some((s) => s.slug === slug) && isValidMuestraUrl(row.value)) result[slug] = row.value.trim();
    }
    return result;
  } catch {
    return {};
  }
}

/** Dirección del adelanto de un signo, o null si todavía no está cargado. */
export async function guiaMuestraUrl(slug: unknown): Promise<string | null> {
  if (typeof slug !== "string") return null;
  const all = await getGuiaMuestraUrls();
  return all[slug] ?? null;
}

/** Signos que ya tienen adelanto cargado (para el selector del formulario). */
export async function signsConMuestra(): Promise<{ slug: string; name: string }[]> {
  const all = await getGuiaMuestraUrls();
  return signs.filter((s) => all[s.slug]).map((s) => ({ slug: s.slug, name: s.name }));
}
