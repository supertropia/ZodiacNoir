// Adelanto de los artículos para miembros: se muestra solo el comienzo (alrededor del 10 %) a quien no es miembro.
// El corte se hace en el servidor, sobre el HTML ya limpio, así el resto del texto nunca llega al navegador.

export const MEMBER_PREVIEW_RATIO = 0.1;
// Para artículos muy cortos, el adelanto nunca baja de este largo (en caracteres de texto).
const MIN_PREVIEW_CHARS = 280;

function textOf(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

/** Parte el HTML en bloques completos (párrafos, subtítulos, listas, citas, imágenes…). */
function splitBlocks(html: string): string[] {
  const blocks = html.match(/<(p|h[1-6]|ul|ol|blockquote|figure|table|div)\b[\s\S]*?<\/\1>|<img\b[^>]*>|<hr\s*\/?>/gi);
  return blocks ?? [];
}

function escapeText(text: string): string {
  return text.replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Corta un texto en una palabra completa, sin dejar una entidad HTML (&amp;) a medias. */
function cutText(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  const base = (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).replace(/&#?\w*$/, "");
  return `${base.replace(/[\s,;:.\-–—]+$/, "")}…`;
}

/**
 * Devuelve el comienzo del artículo (~10 % del texto, con un mínimo para los artículos cortos).
 * Corta siempre al final de un bloque; si un solo párrafo se pasa del límite, lo corta en una palabra.
 */
export function buildMemberPreview(html: string, ratio: number = MEMBER_PREVIEW_RATIO): string {
  const blocks = splitBlocks(html);
  if (blocks.length === 0) return "";

  const total = blocks.reduce((sum, b) => sum + textOf(b).length, 0);
  const target = Math.max(MIN_PREVIEW_CHARS, Math.ceil(total * ratio));

  const out: string[] = [];
  let used = 0;
  for (const block of blocks) {
    const length = textOf(block).length;
    const isHeading = /^<h[1-6]\b/i.test(block);
    if (used >= target) break;
    if (used + length <= target * 1.35) {
      // Un subtítulo suelto al final del adelanto no sirve: se corta antes.
      if (isHeading && used + length >= target) break;
      out.push(block);
      used += length;
      continue;
    }
    // El bloque se pasa del límite: si es un párrafo, se corta en una palabra; si no, se termina acá.
    if (/^<p\b/i.test(block)) {
      const room = Math.max(120, target - used);
      out.push(`<p>${escapeText(cutText(textOf(block), room))}</p>`);
    } else if (out.length === 0) {
      continue;
    }
    break;
  }
  return out.join("\n");
}
