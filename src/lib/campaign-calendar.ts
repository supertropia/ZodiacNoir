// Calendario de campañas: las fechas de cada ocasión ya calculadas (Black Friday, San Valentín, Pascuas…).
// Este archivo no usa la base de datos. Las horas son de Argentina (UTC-3, sin horario de verano).
// "Termina" es siempre el instante en que la ocasión ya pasó: un evento que termina el 27/11 a las 00:00 sigue vigente
// durante todo el 26/11.

export type PresetEvent = {
  /** Identificador estable (por ejemplo "black-friday-2026"). */
  key: string;
  name: string;
  /** Plantilla de diseño (ver store-themes.ts). */
  themeId: string;
  startsAt: Date;
  endsAt: Date;
};

/** Medianoche de Argentina del día indicado (el día puede salirse del mes: se acomoda solo). */
function arMidnight(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 3, 0, 0));
}

/** Día del mes del n-ésimo día de la semana (0 = domingo … 6 = sábado) de un mes. */
function nthWeekday(year: number, month: number, weekday: number, n: number): number {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
}

/** Domingo de Pascuas (calendario gregoriano). */
function easterSunday(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

/** Todos los eventos de un año calendario. */
export function presetEventsForYear(year: number): PresetEvent[] {
  const events: PresetEvent[] = [];
  const add = (slug: string, name: string, themeId: string, startsAt: Date, endsAt: Date) =>
    events.push({ key: `${slug}-${year}`, name, themeId, startsAt, endsAt });

  add("reyes", "Reyes Magos", "reyes", arMidnight(year, 1, 2), arMidnight(year, 1, 7));
  add("san-valentin", "San Valentín", "san-valentin", arMidnight(year, 2, 8), arMidnight(year, 2, 15));
  add("dia-mujer", "Día de la Mujer", "dia-mujer", arMidnight(year, 3, 5), arMidnight(year, 3, 9));

  const easter = easterSunday(year);
  add("pascuas", "Pascuas", "pascuas", arMidnight(year, easter.month, easter.day - 7), arMidnight(year, easter.month, easter.day + 1));

  // Día del Padre y de la Madre en Argentina: tercer domingo de junio y de octubre.
  const padre = nthWeekday(year, 6, 0, 3);
  add("dia-padre", "Día del Padre", "dia-padre", arMidnight(year, 6, padre - 7), arMidnight(year, 6, padre + 1));
  add("primavera", "Primavera", "primavera", arMidnight(year, 9, 19), arMidnight(year, 9, 24));
  const madre = nthWeekday(year, 10, 0, 3);
  add("dia-madre", "Día de la Madre", "dia-madre", arMidnight(year, 10, madre - 7), arMidnight(year, 10, madre + 1));
  add("halloween", "Halloween", "halloween", arMidnight(year, 10, 25), arMidnight(year, 11, 1));

  // Black Friday: el viernes siguiente al cuarto jueves de noviembre. Va de miércoles a domingo; después, Cyber Monday.
  const blackFriday = nthWeekday(year, 11, 4, 4) + 1;
  add("black-friday", "Black Friday", "black-friday", arMidnight(year, 11, blackFriday - 2), arMidnight(year, 11, blackFriday + 3));
  add("cyber-monday", "Cyber Monday", "cyber", arMidnight(year, 11, blackFriday + 3), arMidnight(year, 11, blackFriday + 5));

  add("navidad", "Navidad", "navidad", arMidnight(year, 12, 18), arMidnight(year, 12, 26));
  add("fin-de-ano", "Fin de año", "fin-de-ano", arMidnight(year, 12, 26), arMidnight(year + 1, 1, 2));

  return events;
}

/** Los eventos de varios años que todavía no terminaron, ordenados por fecha. */
export function upcomingPresetEvents(years: number[], now: Date = new Date()): PresetEvent[] {
  return years
    .flatMap((year) => presetEventsForYear(year))
    .filter((event) => event.endsAt.getTime() > now.getTime())
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}
