/**
 * Parte el HTML de un artículo en dos para insertar a mitad de camino el bloque «Siguiente paso».
 *  1) Si el artículo tiene 3 subtítulos (H2) o más, corta justo antes del subtítulo del medio.
 *  2) Si tiene menos, corta después del párrafo del medio (solo párrafos sueltos: nunca dentro de una cita,
 *     una lista, una tabla o una imagen con pie).
 *  3) Si el texto es muy corto (menos de 4 párrafos sueltos y menos de 3 subtítulos) devuelve null: en ese caso
 *     el bloque se muestra solo al final del artículo.
 */
export function splitAtMiddleHeading(html: string): [string, string] | null {
  const headings: number[] = [];
  const headingRe = /<h2[\s>]/gi;
  let match: RegExpExecArray | null;
  while ((match = headingRe.exec(html)) !== null) headings.push(match.index);
  if (headings.length >= 3) {
    const at = headings[Math.floor(headings.length / 2)];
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
