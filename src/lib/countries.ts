/**
 * Países de las visitas. Se guarda SOLO el código de país de 2 letras (AR, MX, ES…) que informa
 * Vercel en cada pedido; nunca la dirección IP ni nada que identifique a una persona.
 * Este archivo no toca la base de datos: lo usan el servidor y el panel.
 */

/** Código que se guarda cuando no se pudo saber el país. */
export const UNKNOWN_COUNTRY = "XX";

/** Deja un código de país válido (2 letras mayúsculas) o «XX» si no lo es. */
export function normalizeCountryCode(raw: string | null | undefined): string {
  const code = (raw ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : UNKNOWN_COUNTRY;
}

let displayNames: Intl.DisplayNames | null | undefined;

/** Nombre del país en español («AR» → «Argentina»). */
export function countryName(code: string): string {
  if (!code || code === UNKNOWN_COUNTRY) return "Sin datos de país";
  try {
    if (displayNames === undefined) displayNames = new Intl.DisplayNames(["es"], { type: "region" });
    return displayNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Bandera del país como emoji («AR» → 🇦🇷). */
export function countryFlag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code) || code === UNKNOWN_COUNTRY) return "🌐";
  return String.fromCodePoint(...Array.from(code).map((c) => 127397 + c.charCodeAt(0)));
}

export type CountryStat = { code: string; views: number; entries: number };

export type CountryRow = { day: string; path: string; country: string; views: number; entries: number };

/**
 * Suma las filas por país. `from` es el primer día (AAAA-MM-DD) que entra, o null para todo el
 * historial; `pathFilter` deja solo ciertas páginas (por ejemplo, las del blog).
 */
export function summarizeCountries(
  rows: CountryRow[],
  from: string | null,
  pathFilter?: (path: string) => boolean
): CountryStat[] {
  const byCountry = new Map<string, CountryStat>();
  for (const r of rows) {
    if (from && r.day < from) continue;
    if (pathFilter && !pathFilter(r.path)) continue;
    const s = byCountry.get(r.country) ?? { code: r.country, views: 0, entries: 0 };
    s.views += r.views;
    s.entries += r.entries;
    byCountry.set(r.country, s);
  }
  return Array.from(byCountry.values()).sort((a, b) => b.views - a.views || b.entries - a.entries);
}
