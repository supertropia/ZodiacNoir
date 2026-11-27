// Ayudas para los campos de fecha y hora del panel (<input type="datetime-local">).
// Ese campo trabaja con la hora de tu computadora; en la base se guarda en formato universal (ISO).

const pad = (n: number) => String(n).padStart(2, "0");

/** Convierte una fecha ISO al texto que entiende el campo («2026-11-27T00:00»), en la hora de tu computadora. */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Convierte el texto del campo en una fecha ISO (o "" si está vacío o no es válido). */
export function localInputToIso(value: string): string {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

/** «27 nov 2026, 23:59» en hora de Argentina, para mostrar en el panel. */
export function formatAdminDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
