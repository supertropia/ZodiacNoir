// Imágenes y PDF de los newsletters: reglas compartidas entre el panel, la API y la dirección pública.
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
export const ALLOWED_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "pdf"];

/** Los PDF (guías, regalos, material para descargar) también se guardan en la carpeta del newsletter. */
export const PDF_TYPE = "application/pdf";
/** Los PDF se suben directo desde el navegador a Vercel Blob, así que admiten más peso que las imágenes. */
export const MAX_NEWSLETTER_PDF_BYTES = 50 * 1024 * 1024; // 50 MB

export function isPdfName(name: string): boolean {
  return name.toLowerCase().endsWith(".pdf");
}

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

/** ¿Es una fecha con formato AAAA-MM-DD? */
export function isIsoDate(input: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(input) && !Number.isNaN(Date.parse(input));
}

/** Nombre automático de la carpeta de un newsletter: la fecha, y el tema si se escribe (2026-12-15-luna-nueva). */
export function buildFolderName(date: string, topic: string): string {
  const t = slugify(topic);
  return cleanFolderName(t ? `${date}-${t}` : date);
}

/** Si la carpeta empieza con una fecha (AAAA-MM-DD), la devuelve; si no, null. */
export function folderDate(folder: string): string | null {
  const m = folder.match(/^(\d{4}-\d{2}-\d{2})(?:-|$)/);
  return m ? m[1] : null;
}

/** Siguiente número de orden libre en una carpeta, mirando los nombres que ya tiene (…-01-…, …-02-…). */
export function nextImageNumber(existingNames: string[]): number {
  let max = 0;
  for (const n of existingNames) {
    const m = n.match(/^\d{4}-\d{2}-\d{2}-(\d{2,3})-/);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return max + 1;
}

/**
 * Nombre automático de cada imagen: fecha + número de orden + el nombre que ya tenía.
 * Ejemplo: "Luna llena.JPG" como archivo 2 del 15/12/2026 queda "2026-12-15-02-luna-llena.jpg".
 * Si el nombre original ya empezaba con una fecha o con un número, se los saca para no repetirlos.
 * Devuelve "" si el formato no sirve.
 */
export function buildImageName(date: string, number: number, original: string): string {
  const dot = original.lastIndexOf(".");
  if (dot <= 0) return "";
  const ext = original.slice(dot + 1).toLowerCase().trim();
  if (!ALLOWED_EXTENSIONS.includes(ext)) return "";
  let base = slugify(original.slice(0, dot))
    .replace(/^\d{4}-\d{2}-\d{2}-?/, "")
    .replace(/^\d{1,3}-/, "")
    .replace(/-+$/, "");
  if (!base) base = ext === "pdf" ? "archivo" : "imagen";
  const nn = String(number).padStart(2, "0");
  return cleanFileName(`${date}-${nn}-${base}.${ext}`);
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
