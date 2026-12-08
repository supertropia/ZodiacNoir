/**
 * Elige solo, de forma pareja, qué páginas de un PDF completo se regalan como muestra.
 *
 * Regla: la portada, las 2 páginas siguientes (índice o introducción) y el resto repartidas a lo largo del PDF,
 * hasta un máximo de 10 páginas. En un PDF corto se regala menos de la mitad para no entregar el producto entero.
 * Para el mismo PDF siempre sale lo mismo (no hay azar), así que se puede rehacer sin sorpresas.
 */

export const SAMPLE_MAX_PAGES = 10;

/** Cuántas páginas se regalan de un PDF de `total` páginas. */
export function sampleSize(total: number): number {
  if (total <= 3) return 1;
  if (total <= 6) return Math.ceil(total / 2);
  return Math.min(SAMPLE_MAX_PAGES, Math.max(3, Math.round(total * 0.35)));
}

/** Lista de páginas (empezando en 1), ordenada y sin repetidas. */
export function autoSamplePages(total: number): number[] {
  if (!Number.isFinite(total) || total < 1) return [];
  const count = sampleSize(total);
  const picked = new Set<number>();
  for (let n = 1; n <= Math.min(count, 3); n += 1) picked.add(n);

  const remaining = count - picked.size;
  if (remaining > 0) {
    const first = picked.size + 1;
    const span = total - first + 1;
    for (let i = 1; i <= remaining; i += 1) {
      let page = first + Math.floor((i * span) / (remaining + 1));
      // Si por casualidad ya está elegida, se toma la siguiente libre.
      while (picked.has(page) && page < total) page += 1;
      while (picked.has(page) && page > 1) page -= 1;
      picked.add(page);
    }
  }
  return Array.from(picked).sort((a, b) => a - b);
}

/** Convierte [1, 2, 3, 9, 10] en «1-3, 9-10» para mostrarlo. */
export function describePages(pages: number[]): string {
  const parts: string[] = [];
  let start = 0;
  for (let i = 0; i < pages.length; i += 1) {
    if (i === 0) start = pages[i];
    const isEnd = i === pages.length - 1 || pages[i + 1] !== pages[i] + 1;
    if (isEnd) {
      parts.push(start === pages[i] ? String(start) : `${start}-${pages[i]}`);
      if (i < pages.length - 1) start = pages[i + 1];
    }
  }
  return parts.join(", ");
}
