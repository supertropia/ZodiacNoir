// Qué plantilla de temporada tiene la tienda ahora (y, si se quiere, cuándo empieza y cuándo termina).
//
// Se guarda como un solo texto JSON en la tabla de ajustes del sitio (SiteSetting), igual que el banner y la
// novedad de la portada: no hace falta tocar la base de datos.
// Fuera de las fechas elegidas, la tienda vuelve sola a su diseño normal.

import { prisma, safeQuery } from "@/lib/prisma";
import { getStoreTheme, type StoreTheme } from "@/lib/store-themes";
import { loadActiveEvent } from "@/lib/campaign-event";

export type StoreThemeSetting = {
  /** Id de la plantilla (ver store-themes.ts) o "" si no hay ninguna. */
  themeId: string;
  /** Desde cuándo se aplica (fecha ISO) o null = desde ya. */
  startsAt: string | null;
  /** Hasta cuándo se aplica (fecha ISO) o null = hasta que la quites. */
  endsAt: string | null;
};

export const EMPTY_THEME_SETTING: StoreThemeSetting = { themeId: "", startsAt: null, endsAt: null };

const KEY = "store_theme";

function isoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function parseStored(raw: string | null | undefined): StoreThemeSetting {
  if (!raw) return { ...EMPTY_THEME_SETTING };
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    return {
      themeId: typeof data.themeId === "string" && getStoreTheme(data.themeId) ? data.themeId : "",
      startsAt: isoOrNull(data.startsAt),
      endsAt: isoOrNull(data.endsAt),
    };
  } catch {
    return { ...EMPTY_THEME_SETTING };
  }
}

/** Lo que ve el panel: la configuración guardada, esté o no vigente. */
export async function getStoreThemeSetting(): Promise<StoreThemeSetting> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: KEY } }));
    return parseStored(row?.value);
  } catch {
    return { ...EMPTY_THEME_SETTING };
  }
}

/** ¿Está vigente ahora esta configuración? (hay plantilla y estamos dentro de las fechas). */
export function isThemeSettingLive(setting: StoreThemeSetting, now: Date = new Date()): boolean {
  if (!setting.themeId) return false;
  if (setting.startsAt && new Date(setting.startsAt).getTime() > now.getTime()) return false;
  if (setting.endsAt && new Date(setting.endsAt).getTime() <= now.getTime()) return false;
  return true;
}

/** Lo que ve el público: la plantilla vigente o null (la tienda con su diseño normal). Nunca lanza error. */
export async function getActiveStoreTheme(): Promise<StoreTheme | null> {
  // Si hay un evento encendido en el calendario, manda su plantilla.
  const event = await loadActiveEvent();
  const eventTheme = event ? getStoreTheme(event.themeId) : null;
  if (eventTheme) return eventTheme;
  const setting = await getStoreThemeSetting();
  return isThemeSettingLive(setting) ? getStoreTheme(setting.themeId) : null;
}

type Result = { ok: true } | { ok: false; error: string };

/** Guarda la plantilla elegida y sus fechas (opcionales). themeId vacío = quitar la plantilla. */
export async function saveStoreThemeSetting(input: unknown): Promise<Result> {
  if (!input || typeof input !== "object") return { ok: false, error: "No llegaron los datos de la plantilla." };
  const body = input as Record<string, unknown>;

  const themeId = typeof body.themeId === "string" ? body.themeId : "";
  if (themeId && !getStoreTheme(themeId)) return { ok: false, error: "Esa plantilla no existe." };

  const startsAt = isoOrNull(body.startsAt);
  const endsAt = isoOrNull(body.endsAt);
  if (body.startsAt && !startsAt) return { ok: false, error: "La fecha de inicio no es válida." };
  if (body.endsAt && !endsAt) return { ok: false, error: "La fecha de fin no es válida." };
  if (startsAt && endsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    return { ok: false, error: "La fecha de fin tiene que ser posterior a la de inicio." };
  }

  const value: StoreThemeSetting = themeId ? { themeId, startsAt, endsAt } : { ...EMPTY_THEME_SETTING };
  const json = JSON.stringify(value);
  await prisma.siteSetting.upsert({
    where: { key: KEY },
    update: { value: json },
    create: { key: KEY, value: json },
  });
  return { ok: true };
}
