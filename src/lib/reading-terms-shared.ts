// Partes de las condiciones y del mensaje de recepción de las lecturas que no dependen del servidor:
// se usan tanto en el panel (navegador) como en los correos. Sin importaciones de base de datos.
// Las fechas de entrega (de 5 a 7 días hábiles) las calcula y agrega el correo solo: el mensaje es texto libre.

/** Datos del PDF de condiciones vigente. */
export type ReadingTerms = {
  url: string;
  name: string;
  /** Número de versión: sube solo cada vez que se sube un PDF nuevo. */
  version: number;
  /** Fecha ISO de la última actualización. */
  updatedAt: string;
};

export const RECEPTION_MESSAGE_MAX = 1500;

export const DEFAULT_RECEPTION_MESSAGE =
  "Cada lectura se escribe de forma personal, a partir de los datos que cargaste, y te la enviaremos en PDF a este correo.\n\nSi en el plazo indicado no la ves en tu bandeja de entrada, revisa también la carpeta de spam o correo no deseado.";

/** Fecha sin hora, en horario de Argentina, por ejemplo "martes, 24 de noviembre de 2026". */
export function formatArgentinaDate(date: Date): string {
  return date.toLocaleDateString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
