/**
 * «Recordarme en este equipo» (se usa solo en el navegador).
 *
 * - Con la casilla marcada (lo normal), la sesión dura 30 días en ese navegador.
 * - Con la casilla desmarcada, la sesión se cierra sola cuando se vuelve a abrir el sitio después de
 *   haber cerrado el navegador (ver SessionGuard). Pensado para computadoras compartidas.
 *
 * La elección y la última vez que el sitio estuvo abierto se guardan en localStorage.
 */

export const REMEMBER_KEY = "zn-remember";
export const LAST_SEEN_KEY = "zn-last-seen";
export const TAB_ALIVE_KEY = "zn-tab-alive";

/** Cuánto tiempo sin tener el sitio abierto se considera «cerré el navegador». */
export const AWAY_LIMIT_MS = 30 * 60 * 1000;

/** Guarda si la persona quiere que la recuerden en este equipo. */
export function saveRememberChoice(remember: boolean): void {
  try {
    window.localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
    // Marca el momento del pedido de ingreso: el enlace del correo vale 15 minutos y no debe
    // contarse como «navegador cerrado» al usarlo.
    window.localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
  } catch {
    // Sin almacenamiento (navegación privada): se usa el comportamiento normal.
  }
}

/** true salvo que la persona haya desmarcado la casilla en este navegador. */
export function readRememberChoice(): boolean {
  try {
    return window.localStorage.getItem(REMEMBER_KEY) !== "0";
  } catch {
    return true;
  }
}

/** Anota que el sitio está abierto ahora. */
export function touchLastSeen(): void {
  try {
    window.localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
  } catch {
    // sin almacenamiento
  }
}

/** Milisegundos desde la última vez que el sitio estuvo abierto (Infinity si no hay dato). */
export function msSinceLastSeen(): number {
  try {
    const raw = window.localStorage.getItem(LAST_SEEN_KEY);
    const value = raw ? Number(raw) : NaN;
    return Number.isFinite(value) ? Date.now() - value : Infinity;
  } catch {
    return Infinity;
  }
}
