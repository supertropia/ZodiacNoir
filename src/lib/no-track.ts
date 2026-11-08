import { cookies } from "next/headers";

/**
 * Marca de "este equipo no cuenta en las estadísticas".
 *
 * La administración puede activarla desde el panel (botón en «Estadísticas del blog»). Guarda una
 * cookie en ese navegador, así las visitas de ese equipo no se cuentan aunque no hayas iniciado
 * sesión. Complementa la regla que ya existía: con sesión de administradora tampoco se cuenta.
 */
export const NO_TRACK_COOKIE = "zn-no-track";

/** true si el navegador que hace el pedido tiene la marca de «no contar». Nunca lanza error. */
export function isNoTrackDevice(): boolean {
  try {
    return cookies().get(NO_TRACK_COOKIE)?.value === "1";
  } catch {
    return false;
  }
}
