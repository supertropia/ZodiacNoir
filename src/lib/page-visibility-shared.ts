// Visibilidad de páginas: partes que no tocan la base de datos (se pueden usar también en el navegador).
//
// Una página puede estar en tres estados:
//   - "visible":   abierta para todo el público.
//   - "hidden":    oculta; el público ve la pantalla "Próximamente".
//   - "scheduled": se abre sola en la fecha y hora elegidas (hora de Buenos Aires).
// La administración siempre puede ver la página para revisarla.

export const PAGE_KEYS = ["lecturas", "comunidad", "cursos", "carrito"] as const;
export type PageKey = (typeof PAGE_KEYS)[number];

export type PageMode = "visible" | "hidden" | "scheduled";
export const PAGE_MODES: PageMode[] = ["visible", "hidden", "scheduled"];

export const PAGE_LABELS: Record<PageKey, string> = {
  lecturas: "Lecturas personalizadas",
  comunidad: "Comunidad Zodiac Noir",
  cursos: "Cursos",
  carrito: "Carrito de compras",
};

export const PAGE_PATHS: Record<PageKey, string> = {
  lecturas: "/lecturas",
  comunidad: "/comunidad",
  cursos: "/cursos",
  carrito: "/carrito",
};

export function isPageKey(value: unknown): value is PageKey {
  return typeof value === "string" && (PAGE_KEYS as readonly string[]).includes(value);
}

export function isPageMode(value: unknown): value is PageMode {
  return typeof value === "string" && (PAGE_MODES as string[]).includes(value);
}

/** Zona horaria con la que se eligen y se muestran las horas de apertura. */
export const PAGE_TIME_ZONE = "America/Argentina/Buenos_Aires";

// Argentina no usa horario de verano: la hora local es siempre UTC-3.
const AR_OFFSET_HOURS = 3;
const LOCAL_INPUT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/**
 * Convierte lo que escribe la persona en el selector de fecha y hora ("2026-11-15T09:30"),
 * entendido SIEMPRE como hora de Buenos Aires, en un instante exacto. Devuelve null si no es válido.
 */
export function arLocalInputToDate(value: unknown): Date | null {
  if (typeof value !== "string" || !LOCAL_INPUT_RE.test(value)) return null;
  const date = new Date(`${value}:00-0${AR_OFFSET_HOURS}:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Lo contrario: un instante → texto para el selector de fecha y hora, en hora de Buenos Aires. */
export function dateToArLocalInput(date: Date): string {
  return new Date(date.getTime() - AR_OFFSET_HOURS * 60 * 60 * 1000).toISOString().slice(0, 16);
}

/** Fecha y hora legibles en horario de Buenos Aires (el servidor corre en UTC). */
export function formatArDateTime(date: Date): string {
  return date.toLocaleString("es-AR", {
    timeZone: PAGE_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** ¿Está abierta la página para el público en este instante? */
export function isPageOpen(mode: PageMode, publishAt: Date | null, now: Date = new Date()): boolean {
  if (mode === "visible") return true;
  if (mode === "scheduled") return publishAt !== null && publishAt.getTime() <= now.getTime();
  return false;
}
