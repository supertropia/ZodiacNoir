/**
 * Parte el HTML de un artículo en dos para insertar arriba el bloque «Siguiente paso».
 *  1) Si el artículo tiene 2 subtítulos (H2) o más, corta justo antes del SEGUNDO subtítulo: así el bloque aparece
 *     después de la introducción y del primer apartado, sin quedar enterrado en la mitad del texto.
 *  2) Si tiene menos, corta después del párrafo del medio (solo párrafos sueltos: nunca dentro de una cita,
 *     una lista, una tabla o una imagen con pie).
 *  3) Si el texto es muy corto (menos de 4 párrafos sueltos y menos de 2 subtítulos) devuelve null: en ese caso
 *     el bloque se muestra solo al final del artículo.
 */
export function splitAtMiddleHeading(html: string): [string, string] | null {
  const headings: number[] = [];
  const headingRe = /<h2[\s>]/gi;
  let match: RegExpExecArray | null;
  while ((match = headingRe.exec(html)) !== null) headings.push(match.index);
  if (headings.length >= 2) {
    const at = headings[1];
    return [html.slice(0, at), html.slice(at)];
  }

  // Cierres de párrafo que no están dentro de otro contenedor.
  const tagRe = /<(\/?)(blockquote|ul|ol|table|figure|div|details|section|aside)\b[^>]*>|<\/p>/gi;
  let depth = 0;
  const cuts: number[] = [];
  while ((match = tagRe.exec(html)) !== null) {
    if (match[0].toLowerCase() === "</p>") {
      if (depth === 0) cuts.push(match.index + match[0].length);
    } else if (match[1] === "/") {
      depth = Math.max(0, depth - 1);
    } else if (!match[0].endsWith("/>")) {
      depth += 1;
    }
  }
  if (cuts.length < 4) return null;
  const at = cuts[Math.floor(cuts.length / 2) - 1];
  return [html.slice(0, at), html.slice(at)];
}

/**
 * Dónde cae el cartel del código de descuento: justo después del primer párrafo suelto que sigue al SEGUNDO
 * subtítulo (H2). Así el subtítulo no queda solo y el cartel aparece cuando la persona ya está leyendo.
 * Devuelve null si el artículo tiene menos de 2 subtítulos o ese subtítulo no tiene un párrafo propio.
 */
function codeCutIndex(html: string): number | null {
  const headings: number[] = [];
  const headingRe = /<h2[\s>]/gi;
  let match: RegExpExecArray | null;
  while ((match = headingRe.exec(html)) !== null) headings.push(match.index);
  if (headings.length < 2) return null;
  const from = headings[1];
  const until = headings[2] ?? html.length;

  const tagRe = /<(\/?)(blockquote|ul|ol|table|figure|div|details|section|aside)\b[^>]*>|<\/p>/gi;
  tagRe.lastIndex = from;
  let depth = 0;
  while ((match = tagRe.exec(html)) !== null) {
    if (match.index >= until) break;
    if (match[0].toLowerCase() === "</p>") {
      if (depth === 0) return match.index + match[0].length;
    } else if (match[1] === "/") {
      depth = Math.max(0, depth - 1);
    } else if (!match[0].endsWith("/>")) {
      depth += 1;
    }
  }
  return null;
}

export type ArticleBlockSplit = {
  /** Trozos del artículo, en orden. */
  segments: string[];
  /** blocks[i] es lo que va entre segments[i] y segments[i+1]. */
  blocks: ("mid" | "code")[];
  /** true si el cartel del código ya quedó dentro del texto (si no, va al final del artículo, como antes). */
  codeInside: boolean;
};

/**
 * Parte el artículo para insertar dos bloques: el «Siguiente paso» a mitad de camino (como siempre) y el cartel del
 * código de descuento después del segundo subtítulo. Devuelve null si no hay dónde cortar.
 */
export function splitArticleBlocks(html: string): ArticleBlockSplit | null {
  const mid = splitAtMiddleHeading(html);
  const midAt = mid ? mid[0].length : null;
  const codeAt = codeCutIndex(html);

  const cuts: { at: number; kind: "mid" | "code" }[] = [];
  if (codeAt !== null) cuts.push({ at: codeAt, kind: "code" });
  if (midAt !== null) cuts.push({ at: midAt, kind: "mid" });
  if (cuts.length === 0) return null;
  cuts.sort((a, b) => a.at - b.at);

  const segments: string[] = [];
  let last = 0;
  for (const cut of cuts) {
    segments.push(html.slice(last, cut.at));
    last = cut.at;
  }
  segments.push(html.slice(last));
  return { segments, blocks: cuts.map((c) => c.kind), codeInside: codeAt !== null };
}
