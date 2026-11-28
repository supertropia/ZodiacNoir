// Verificación «no soy un robot» con Cloudflare Turnstile (gratis).
//
// Se activa SOLO si las dos claves están cargadas en Vercel:
//   NEXT_PUBLIC_TURNSTILE_SITE_KEY  (clave pública, la usa el navegador)
//   TURNSTILE_SECRET_KEY            (clave secreta, solo la ve el servidor)
// Si falta alguna, el control queda apagado y la web funciona como siempre (así una clave mal cargada nunca
// deja a nadie sin poder entrar o comprar).

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function isTurnstileEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  const first = forwarded ? forwarded.split(",")[0]?.trim() : "";
  return first || req.headers.get("x-real-ip");
}

/**
 * ¿Pasó la verificación? Si Turnstile no está activado, responde que sí.
 * Si Cloudflare no responde (caída de red), deja pasar y lo registra: es preferible a bloquear a personas reales.
 * Si Cloudflare responde que NO, o falta el código de verificación, se rechaza.
 */
export async function verifyTurnstile(req: Request, token: unknown): Promise<boolean> {
  if (!isTurnstileEnabled()) return true;
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) return false;

  const form = new URLSearchParams();
  form.set("secret", process.env.TURNSTILE_SECRET_KEY ?? "");
  form.set("response", token);
  const ip = clientIp(req);
  if (ip) form.set("remoteip", ip);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(VERIFY_URL, { method: "POST", body: form, signal: controller.signal, cache: "no-store" });
    if (!res.ok) {
      console.error("Turnstile respondió con el código", res.status, "— se deja pasar la solicitud.");
      return true;
    }
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (error) {
    console.error("No se pudo consultar a Turnstile — se deja pasar la solicitud:", error);
    return true;
  } finally {
    clearTimeout(timer);
  }
}

export const TURNSTILE_FAIL_MESSAGE = "No pudimos comprobar que eres una persona. Recarga la página e inténtalo de nuevo.";
