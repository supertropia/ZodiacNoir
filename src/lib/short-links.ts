import { randomInt } from "crypto";
import { prisma, safeQuery } from "@/lib/prisma";
import { TRAFFIC_SOURCES, buildTrackedUrl, sanitizeCampaign } from "@/lib/traffic-sources";

/**
 * Links cortos propios (zodiacnoirweb.com/l/abc123) para compartir con seguimiento.
 *
 * Un link corto guarda la página, la red (YouTube, Instagram…) y el nombre de campaña. Al abrirlo, /l/<código>
 * redirige a la página con los parámetros utm_* puestos, así que SiteTracker y las estadísticas funcionan igual
 * que con el link largo. Si pides dos veces el mismo link (misma página, red y campaña) obtienes el mismo código.
 */

// Sin letras ni números que se confunden (0/o, 1/l/i) para poder dictar o leer el código sin errores.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const CODE_LENGTH = 6;

export const SHORT_LINK_PREFIX = "/l/";

export function generateCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

export function isValidCode(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9]{4,12}$/.test(value);
}

/**
 * Solo se aceptan páginas propias del sitio: empiezan con una sola "/", sin "//", sin "\\", sin parámetros,
 * y no pueden ser el panel ni la API. Puede terminar en un #ancla simple (por ejemplo /tienda#seccion-imprimibles)
 * para llevar directo a una parte de la página. Así el acortador nunca puede mandar a una persona a otro sitio.
 */
export function isSafeInternalPath(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length === 0 || value.length > 200) return false;
  if (!/^\/[a-zA-Z0-9\-_./%]*(#[a-z0-9-]{1,60})?$/.test(value)) return false;
  if (value.startsWith("//") || value.includes("..")) return false;
  if (/^\/(admin|api|ingresar|_next)(\/|#|$)/.test(value)) return false;
  return true;
}

export type ShortLinkInput = { path: unknown; source: unknown; campaign: unknown };

/** Devuelve el código del link corto para esa combinación (lo crea si todavía no existe). null si los datos no son válidos. */
export async function getOrCreateShortLink(input: ShortLinkInput): Promise<string | null> {
  if (!isSafeInternalPath(input.path)) return null;
  const sourceKey = typeof input.source === "string" ? input.source : "";
  const source = TRAFFIC_SOURCES.find((s) => s.key === sourceKey && s.shareable);
  if (!source) return null;
  const path = input.path;
  const campaign = sanitizeCampaign(input.campaign);
  const where = { path_source_campaign: { path, source: source.key, campaign } };

  const existing = await safeQuery(() => prisma.shortLink.findUnique({ where, select: { code: true } }));
  if (existing) return existing.code;

  // Casi nunca hay choque de códigos, pero si pasa se prueba con otro. Si dos pedidos crean lo mismo a la vez, gana el primero.
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const created = await prisma.shortLink.create({
        data: { code: generateCode(), path, source: source.key, campaign },
        select: { code: true },
      });
      return created.code;
    } catch {
      const again = await safeQuery(() => prisma.shortLink.findUnique({ where, select: { code: true } }));
      if (again) return again.code;
    }
  }
  return null;
}

/** Dirección (con parámetros utm_*) a la que redirige un link corto. */
export function shortLinkTarget(link: { path: string; source: string; campaign: string }): string {
  return buildTrackedUrl("", link.path, link.source, link.campaign);
}
