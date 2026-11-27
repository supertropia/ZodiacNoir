// Reglas de los códigos de descuento que no necesitan base de datos: se usan tanto en el servidor como en los
// componentes de la página. Todo lo que toca la base está en discount-codes.ts (solo servidor).

/** Letras y números sin los que se confunden (sin 0/O, 1/I/L). 31 símbolos. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_MIN_LENGTH = 4;
export const CODE_MAX_LENGTH = 16;
/** Largo de los códigos que crea el sistema: 6 símbolos = más de 887 millones de combinaciones. */
export const CODE_GENERATED_LENGTH = 6;

/** Mismo mensaje para cualquier fallo, así nadie puede averiguar qué códigos existen. */
export const CODE_INVALID_MESSAGE = "Este código no es válido o ya no está disponible.";
export const CODE_RATE_LIMIT_MESSAGE = "Hiciste demasiados intentos seguidos. Espera unos minutos y vuelve a probar.";

/**
 * Deja el código en su forma única: sin espacios, guiones ni guiones bajos y en mayúsculas.
 * Devuelve null si no es un texto, si es demasiado largo o si tiene algo que no sea letra o número
 * (así nunca pasa a la base de datos nada raro).
 */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== "string" || input.length === 0 || input.length > 40) return null;
  const cleaned = input.replace(/[\s\-_]/g, "").toUpperCase();
  if (cleaned.length < CODE_MIN_LENGTH || cleaned.length > CODE_MAX_LENGTH) return null;
  if (!/^[A-Z0-9]+$/.test(cleaned)) return null;
  return cleaned;
}

/** Estados de un código. "exhausted" = ya se usó el máximo de veces. */
export type CodeAvailability = "active" | "scheduled" | "expired" | "off" | "exhausted";

export function codeAvailability(
  c: { active: boolean; startsAt: Date | null; endsAt: Date | null; maxUses: number | null; usedCount: number },
  now: Date = new Date()
): CodeAvailability {
  if (!c.active) return "off";
  if (c.startsAt && c.startsAt.getTime() > now.getTime()) return "scheduled";
  if (c.endsAt && c.endsAt.getTime() <= now.getTime()) return "expired";
  if (c.maxUses !== null && c.usedCount >= c.maxUses) return "exhausted";
  return "active";
}

/** Un pago iniciado y no completado libera su uso pasado este tiempo. */
export const RESERVATION_HOURS = 3;

/** Lo que devuelve la comprobación de un código para mostrarlo en pantalla. */
export type AppliedCode = { code: string; pct: number };

/** Correo válido para usar de «una vez por persona» (sin validar que exista). */
export function cleanEmailForCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const e = input.trim().toLowerCase();
  if (e.length < 5 || e.length > 160) return null;
  if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(e)) return null;
  return e;
}
