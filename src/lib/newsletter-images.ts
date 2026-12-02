// Imágenes de los newsletters: reglas compartidas entre el panel, la API y la dirección pública.
//
// Dónde viven: en Vercel Blob, dentro de la carpeta "newsletter/<carpeta-del-newsletter>/<archivo>".
// Cómo se ven desde afuera: https://zodiacnoirweb.com/emails/img/<carpeta-del-newsletter>/<archivo>
// (esa dirección es la que se pega en el HTML del correo; siempre empieza igual, así que es fácil de reconocer).

export const NEWSLETTER_BLOB_PREFIX = "newsletter/";
export const NEWSLETTER_PUBLIC_PATH = "/emails/img";

export const MAX_NEWSLETTER_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
/** Por encima de este peso se avisa en el panel que la imagen es pesada para un correo. */
export const HEAVY_IMAGE_BYTES = 400 * 1024;

/** Solo estos formatos: son los que todas las apps de correo muestran bien (nada de WebP ni SVG). */
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif"];
export const ALLOWED_EXTENSIONS = ["jpg", "jpeg", "png", "gif"];

/** Convierte cualquier texto en un nombre seguro: minúsculas, sin tildes, sin espacios ni símbolos. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Nombre de la carpeta de un newsletter (por ejemplo "2026-12-15-luna-nueva"). Devuelve "" si no queda nada válido. */
export function cleanFolderName(input: string): string {
  return slugify(input);
}

/** Nombre de archivo limpio con su extensión (por ejemplo "01-cabecera.jpg"). Devuelve "" si el formato no sirve. */
export function cleanFileName(input: string): string {
  const dot = input.lastIndexOf(".");
  if (dot <= 0) return "";
  const ext = input.slice(dot + 1).toLowerCase().trim();
  if (!ALLOWED_EXTENSIONS.includes(ext)) return "";
  const base = slugify(input.slice(0, dot));
  if (!base) return "";
  return `${base}.${ext === "jpeg" ? "jpg" : ext}`;
}

/** ¿Es un trozo de dirección válido (carpeta o archivo ya limpios)? Se usa para no dejar pasar rutas raras. */
export function isSafePart(part: string): boolean {
  return /^[a-z0-9][a-z0-9.-]{0,80}$/.test(part) && !part.includes("..");
}

export type NewsletterImage = {
  folder: string;
  name: string;
  /** Dirección pública para pegar en el correo, sin el dominio: /emails/img/<carpeta>/<archivo>. */
  path: string;
  size: number;
  uploadedAt: string;
};

export function publicPathFor(folder: string, name: string): string {
  return `${NEWSLETTER_PUBLIC_PATH}/${folder}/${name}`;
}
