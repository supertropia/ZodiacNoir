import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { isAdminEmail } from "./admin";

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

/**
 * Correos de cuentas que nunca se cuentan en las estadísticas (aunque no sean administradoras).
 * Se cargan en la variable de entorno NO_TRACK_EMAILS de Vercel, separados por comas:
 * NO_TRACK_EMAILS="uno@gmail.com,dos@gmail.com". No se escriben en el código porque el repositorio es público.
 */
function getNoTrackEmails(): string[] {
  return (process.env.NO_TRACK_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isNoTrackEmail(email?: string | null): boolean {
  if (!email) return false;
  return getNoTrackEmails().includes(email.trim().toLowerCase());
}

/**
 * true si esta visita NO debe contarse: el navegador tiene la marca de «no contar», o la persona
 * inició sesión con una cuenta de administración o con un correo de la lista NO_TRACK_EMAILS.
 * Nunca lanza error: si algo falla, la visita se cuenta como una normal.
 */
export async function isExcludedFromStats(): Promise<boolean> {
  try {
    if (isNoTrackDevice()) return true;
    const session = await getServerSession(authOptions);
    const email = session?.user?.email;
    return isAdminEmail(email) || isNoTrackEmail(email);
  } catch {
    return false;
  }
}
