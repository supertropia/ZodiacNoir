// Texto «Válido del 27 de noviembre al 30 de noviembre de 2026» que acompaña a cada descuento visible.
// Este archivo no usa la base de datos: lo pueden importar la tienda, los artículos y el panel.
// Las fechas son de Argentina. El «fin» de una oferta se guarda como el instante en que termina (por ejemplo, el
// 01/12 a las 00:00), así que para mostrarlo se resta un minuto: el último día es el 30/11.

const TZ = "America/Argentina/Buenos_Aires";
const dayMonth = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", timeZone: TZ });
const dayMonthYear = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: TZ });
const yearOnly = new Intl.DateTimeFormat("es-AR", { year: "numeric", timeZone: TZ });

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** «Válido del 27 de noviembre al 30 de noviembre de 2026». Sin fechas: «Válido hasta nuevo aviso». */
export function offerValidityText(startsAt: string | Date | null | undefined, endsAt: string | Date | null | undefined): string {
  const start = toDate(startsAt);
  const rawEnd = toDate(endsAt);
  const end = rawEnd ? new Date(rawEnd.getTime() - 60_000) : null;

  if (start && end) {
    const sameYear = yearOnly.format(start) === yearOnly.format(end);
    return sameYear
      ? `Válido del ${dayMonth.format(start)} al ${dayMonthYear.format(end)}`
      : `Válido del ${dayMonthYear.format(start)} al ${dayMonthYear.format(end)}`;
  }
  if (end) return `Válido hasta el ${dayMonthYear.format(end)}`;
  if (start) return `Válido desde el ${dayMonthYear.format(start)}`;
  return "Válido hasta nuevo aviso";
}
