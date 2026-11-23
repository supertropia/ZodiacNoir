/**
 * Parte el HTML de un artículo justo antes del subtítulo (H2) del medio, para poder insertar ahí el bloque «Siguiente paso».
 * Corta siempre antes de un H2 (nunca dentro de un párrafo, lista o cita). Si el artículo tiene menos de 3 subtítulos,
 * devuelve null y no se inserta nada a mitad del texto.
 */
export function splitAtMiddleHeading(html: string): [string, string] | null {
  const positions: number[] = [];
  const re = /<h2[\s>]/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) positions.push(match.index);
  if (positions.length < 3) return null;
  const at = positions[Math.floor(positions.length / 2)];
  return [html.slice(0, at), html.slice(at)];
}
