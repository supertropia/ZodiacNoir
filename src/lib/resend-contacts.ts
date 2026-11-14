import { createHmac, timingSafeEqual } from "crypto";

// Sincronización de los suscriptores del newsletter con los Contactos de Resend.
// La base de datos del sitio es la que manda; Resend recibe una copia (para los envíos desde su panel, los
// «Broadcasts») y avisa por webhook cuando alguien se da de baja allá. Todo se hace con la API de Resend
// directamente, sin librerías extra. Ninguna función lanza errores: si algo falla, el sitio sigue funcionando.

const API = "https://api.resend.com";

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export function isResendWebhookConfigured(): boolean {
  return Boolean(process.env.RESEND_WEBHOOK_SECRET);
}

export type ContactSyncResult = { ok: true; action: "created" | "updated" } | { ok: false; error: string };

function authHeaders(): Record<string, string> {
  return {
    Authorization: `Bearer ${process.env.RESEND_API_KEY ?? ""}`,
    "Content-Type": "application/json",
  };
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function errorText(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
  return body?.message || body?.error || `Resend respondió con el código ${res.status}.`;
}

/**
 * Crea el contacto en Resend o, si ya existe, actualiza si está dado de baja o no.
 * Resend permite 2 pedidos por segundo: si responde que hay demasiados, espera y reintenta una vez.
 */
export async function syncContactToResend(email: string, unsubscribed: boolean, retry = true): Promise<ContactSyncResult> {
  if (!isResendConfigured()) return { ok: false, error: "Falta configurar RESEND_API_KEY en Vercel." };
  try {
    const created = await fetch(`${API}/contacts`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ email, unsubscribed }),
    });
    if (created.ok) return { ok: true, action: "created" };
    if (created.status === 429 && retry) {
      await sleep(1200);
      return syncContactToResend(email, unsubscribed, false);
    }
    if (created.status === 401 || created.status === 403) {
      return { ok: false, error: "La clave de Resend no tiene permiso para los contactos (hace falta «Acceso completo»)." };
    }

    // Si no se pudo crear, lo más probable es que el contacto ya exista: se actualiza.
    const updated = await fetch(`${API}/contacts/${encodeURIComponent(email)}`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ unsubscribed }),
    });
    if (updated.ok) return { ok: true, action: "updated" };
    if (updated.status === 429 && retry) {
      await sleep(1200);
      return syncContactToResend(email, unsubscribed, false);
    }
    return { ok: false, error: await errorText(created.status >= 500 ? created : updated) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "No se pudo conectar con Resend." };
  }
}

/** Pausa entre contactos para no pasar el límite de Resend en las cargas grandes. */
export function pauseBetweenContacts(): Promise<void> {
  return sleep(600);
}

/**
 * Comprueba la firma de un aviso (webhook) de Resend. Resend firma cada aviso con Svix:
 * HMAC-SHA256 de «id.fecha.cuerpo» con el secreto (que empieza con «whsec_»).
 */
export function verifyResendWebhook(
  payload: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  secret: string
): boolean {
  if (!headers.id || !headers.timestamp || !headers.signature) return false;
  const seconds = Number(headers.timestamp);
  if (!Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 5 * 60) return false;

  const key = Buffer.from(secret.startsWith("whsec_") ? secret.slice(6) : secret, "base64");
  const expected = createHmac("sha256", key).update(`${headers.id}.${headers.timestamp}.${payload}`).digest();

  for (const part of headers.signature.split(" ")) {
    const [version, signature] = part.split(",");
    if (version !== "v1" || !signature) continue;
    const given = Buffer.from(signature, "base64");
    if (given.length === expected.length && timingSafeEqual(given, expected)) return true;
  }
  return false;
}
