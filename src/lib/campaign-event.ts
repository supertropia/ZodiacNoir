// Calendario de campañas (servidor): qué evento está encendido ahora y cuánto descuento le toca a cada producto.
//
// Un evento está "vigente" cuando está armado (la casilla del panel) y estamos entre su fecha de inicio y de fin.
// Los porcentajes se definen por categoría. Una subcategoría sin porcentaje propio usa el de su categoría principal.
// Todo se calcula en el servidor, igual que los demás descuentos: lo que se ve es lo que se cobra.

import { cache } from "react";
import { prisma, safeQuery } from "@/lib/prisma";
import { getStoreTheme } from "@/lib/store-themes";
import { EBOOKS_SLUG, PRINTABLES_SLUG } from "@/lib/store-categories";

export const DEFAULT_RULES_KEY = "campaign_default_rules";
export const EVENT_LIMITS = { name: 60, headline: 80, subline: 160, rules: 100 } as const;

export type RuleInput = { categoryId: string; percent: number };

/** Un evento vigente (o una vista previa) con todo lo necesario para mostrarlo y cobrarlo. */
export type ActiveEvent = {
  id: string;
  name: string;
  themeId: string;
  /** Fecha de inicio (ISO). */
  startsAt: string;
  /** Fecha de fin (ISO). */
  endsAt: string;
  headline: string | null;
  subline: string | null;
  /** categoría → porcentaje. */
  rules: Map<string, number>;
  /** categoría → su categoría principal. */
  parents: Map<string, string | null>;
  /** categoría → nombre (para el banner). */
  names: Map<string, string>;
  /** Categorías de los productos viejos que no tienen categoría propia. */
  legacy: { ebooks: string | null; printables: string | null };
  /** true = es una vista previa del panel: no se cobra así. */
  preview: boolean;
};

type CategoryIndex = {
  parents: Map<string, string | null>;
  names: Map<string, string>;
  legacy: ActiveEvent["legacy"];
};

/** Limpia la lista de porcentajes que llega del panel. Devuelve null si algo no es válido. */
export function cleanRules(input: unknown): RuleInput[] | null {
  if (!Array.isArray(input) || input.length > EVENT_LIMITS.rules) return null;
  const byCategory = new Map<string, number>();
  for (const item of input) {
    if (!item || typeof item !== "object") return null;
    const raw = item as Record<string, unknown>;
    const categoryId = typeof raw.categoryId === "string" ? raw.categoryId.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(categoryId)) return null;
    const percent = typeof raw.percent === "number" ? raw.percent : Number(String(raw.percent ?? "").trim().replace(",", "."));
    if (!Number.isFinite(percent)) return null;
    // 0 o vacío = esa categoría no lleva descuento: se ignora.
    if (percent === 0) {
      byCategory.delete(categoryId);
      continue;
    }
    if (percent < 1 || percent > 90 || Math.round(percent) !== percent) return null;
    byCategory.set(categoryId, percent);
  }
  return Array.from(byCategory, ([categoryId, percent]) => ({ categoryId, percent }));
}

/** Los porcentajes generales (se usan en todos los eventos que no tengan porcentajes propios). */
export async function getDefaultRules(): Promise<RuleInput[]> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: DEFAULT_RULES_KEY } }));
    if (!row?.value) return [];
    return cleanRules(JSON.parse(row.value)) ?? [];
  } catch {
    return [];
  }
}

export async function saveDefaultRules(rules: RuleInput[]): Promise<void> {
  const json = JSON.stringify(rules);
  await prisma.siteSetting.upsert({
    where: { key: DEFAULT_RULES_KEY },
    update: { value: json },
    create: { key: DEFAULT_RULES_KEY, value: json },
  });
}

const loadCategoryIndex = cache(async (): Promise<CategoryIndex> => {
  const index: CategoryIndex = { parents: new Map(), names: new Map(), legacy: { ebooks: null, printables: null } };
  try {
    const rows = await safeQuery(() => prisma.storeCategory.findMany({ select: { id: true, slug: true, name: true, parentId: true } }));
    for (const row of rows) {
      index.parents.set(row.id, row.parentId);
      index.names.set(row.id, row.name);
      if (row.slug === EBOOKS_SLUG) index.legacy.ebooks = row.id;
      if (row.slug === PRINTABLES_SLUG) index.legacy.printables = row.id;
    }
  } catch (error) {
    console.error("No se pudieron leer las categorías para el calendario de campañas:", error);
  }
  return index;
});

type EventRow = {
  id: string;
  name: string;
  themeId: string;
  startsAt: Date;
  endsAt: Date;
  headline: string | null;
  subline: string | null;
  rules: { categoryId: string; percent: number }[];
};

async function buildActiveEvent(row: EventRow, preview: boolean): Promise<ActiveEvent> {
  const index = await loadCategoryIndex();
  // Si el evento tiene porcentajes propios, mandan esos; si no, los generales.
  const source = row.rules.length > 0 ? row.rules : await getDefaultRules();
  const rules = new Map<string, number>();
  for (const rule of source) rules.set(rule.categoryId, rule.percent);
  return {
    id: row.id,
    name: row.name,
    themeId: row.themeId,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    headline: row.headline,
    subline: row.subline,
    rules,
    parents: index.parents,
    names: index.names,
    legacy: index.legacy,
    preview,
  };
}

/**
 * El evento vigente ahora (armado y dentro de sus fechas), o null. Nunca lanza error: si algo falla, la tienda
 * se muestra y cobra como siempre. Si hay dos a la vez, gana el que empezó más tarde.
 */
export const loadActiveEvent = cache(async (): Promise<ActiveEvent | null> => {
  try {
    const now = new Date();
    const row = await safeQuery(() =>
      prisma.campaignEvent.findFirst({
        where: { armed: true, startsAt: { lte: now }, endsAt: { gt: now } },
        orderBy: { startsAt: "desc" },
        include: { rules: { select: { categoryId: true, percent: true } } },
      })
    );
    if (!row || !getStoreTheme(row.themeId)) return null;
    return await buildActiveEvent(row, false);
  } catch (error) {
    console.error("No se pudo cargar el evento de campaña vigente:", error);
    return null;
  }
});

/**
 * Vista previa para la administradora. spec = "e:<id de evento>" (con sus porcentajes) o "t:<id de plantilla>"
 * (con los porcentajes generales). QUIEN LA LLAMA TIENE QUE COMPROBAR ANTES QUE ES ADMIN.
 */
export async function loadPreviewEvent(spec: string): Promise<ActiveEvent | null> {
  try {
    if (spec.length > 80) return null;
    if (spec.startsWith("t:")) {
      const theme = getStoreTheme(spec.slice(2));
      if (!theme) return null;
      return await buildActiveEvent(
        { id: `theme-${theme.id}`, name: theme.name, themeId: theme.id, startsAt: new Date(), endsAt: new Date(Date.now() + 7 * 86400000), headline: null, subline: null, rules: [] },
        true
      );
    }
    if (spec.startsWith("e:")) {
      const id = spec.slice(2);
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
      const row = await safeQuery(() =>
        prisma.campaignEvent.findUnique({ where: { id }, include: { rules: { select: { categoryId: true, percent: true } } } })
      );
      if (!row || !getStoreTheme(row.themeId)) return null;
      return await buildActiveEvent(row, true);
    }
  } catch (error) {
    console.error("No se pudo preparar la vista previa del evento:", error);
  }
  return null;
}

/** Porcentaje del evento para un producto (0 si no le toca). Lo usa la tienda para mostrar y el cobro para cobrar. */
export function eventPctForProduct(event: ActiveEvent, product: { categoryId: string | null; kind: string }): number {
  let id: string | null =
    product.categoryId && event.parents.has(product.categoryId)
      ? product.categoryId
      : product.kind === "pdf"
        ? event.legacy.printables
        : event.legacy.ebooks;
  const seen = new Set<string>();
  while (id && !seen.has(id)) {
    seen.add(id);
    const pct = event.rules.get(id);
    if (pct) return pct;
    id = event.parents.get(id) ?? null;
  }
  return 0;
}

/** Las ofertas del evento para el banner: «50 % · Imprimibles», ordenadas de mayor a menor. */
export function eventOffers(event: ActiveEvent): { pct: number; name: string }[] {
  return Array.from(event.rules, ([categoryId, pct]) => ({ pct, name: event.names.get(categoryId) ?? "" }))
    .filter((offer) => offer.name)
    .sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name));
}

export type EventState = "off" | "scheduled" | "active" | "ended";

/** Estado de un evento en este momento. "off" = sin armar (todavía puede estar a tiempo). */
export function eventState(e: { armed: boolean; startsAt: Date; endsAt: Date }, now: Date = new Date()): EventState {
  if (e.endsAt.getTime() <= now.getTime()) return "ended";
  if (!e.armed) return "off";
  if (e.startsAt.getTime() > now.getTime()) return "scheduled";
  return "active";
}

type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

function parseDate(value: unknown, label: string): Parsed<Date> {
  if (typeof value !== "string" || !value) return { ok: false, error: `Falta la fecha de ${label}.` };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { ok: false, error: `La fecha de ${label} no es válida.` };
  return { ok: true, data: date };
}

function optionalText(value: unknown, max: number): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().slice(0, max);
  return trimmed || null;
}

/** Datos para crear un evento propio. */
export function parseNewEvent(body: unknown): Parsed<{ name: string; themeId: string; startsAt: Date; endsAt: Date }> {
  if (!body || typeof body !== "object") return { ok: false, error: "No llegaron los datos del evento." };
  const b = body as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name) return { ok: false, error: "Ponle un nombre al evento." };
  if (name.length > EVENT_LIMITS.name) return { ok: false, error: `El nombre puede tener hasta ${EVENT_LIMITS.name} caracteres.` };
  const themeId = typeof b.themeId === "string" ? b.themeId : "";
  if (!getStoreTheme(themeId)) return { ok: false, error: "Elige una plantilla de diseño." };
  const starts = parseDate(b.startsAt, "inicio");
  if (!starts.ok) return starts;
  const ends = parseDate(b.endsAt, "fin");
  if (!ends.ok) return ends;
  if (ends.data.getTime() <= starts.data.getTime()) return { ok: false, error: "La fecha de fin tiene que ser posterior a la de inicio." };
  return { ok: true, data: { name, themeId, startsAt: starts.data, endsAt: ends.data } };
}

export type EventPatch = {
  armed?: boolean;
  name?: string;
  themeId?: string;
  startsAt?: Date;
  endsAt?: Date;
  headline?: string | null;
  subline?: string | null;
  /** undefined = no tocar · null o [] = quitar los porcentajes propios · lista = reemplazarlos. */
  rules?: RuleInput[] | null;
};

/** Cambios que llegan del panel para un evento existente. */
export function parseEventPatch(body: unknown): Parsed<EventPatch> {
  if (!body || typeof body !== "object") return { ok: false, error: "No llegaron los datos del evento." };
  const b = body as Record<string, unknown>;
  const patch: EventPatch = {};
  if (b.armed !== undefined) {
    if (typeof b.armed !== "boolean") return { ok: false, error: "El estado del evento no es válido." };
    patch.armed = b.armed;
  }
  if (b.name !== undefined) {
    const name = typeof b.name === "string" ? b.name.trim() : "";
    if (!name || name.length > EVENT_LIMITS.name) return { ok: false, error: `El nombre debe tener entre 1 y ${EVENT_LIMITS.name} caracteres.` };
    patch.name = name;
  }
  if (b.themeId !== undefined) {
    if (typeof b.themeId !== "string" || !getStoreTheme(b.themeId)) return { ok: false, error: "Esa plantilla no existe." };
    patch.themeId = b.themeId;
  }
  if (b.startsAt !== undefined) {
    const d = parseDate(b.startsAt, "inicio");
    if (!d.ok) return d;
    patch.startsAt = d.data;
  }
  if (b.endsAt !== undefined) {
    const d = parseDate(b.endsAt, "fin");
    if (!d.ok) return d;
    patch.endsAt = d.data;
  }
  const headline = optionalText(b.headline, EVENT_LIMITS.headline);
  if (headline !== undefined) patch.headline = headline;
  const subline = optionalText(b.subline, EVENT_LIMITS.subline);
  if (subline !== undefined) patch.subline = subline;
  if (b.rules !== undefined) {
    if (b.rules === null) patch.rules = null;
    else {
      const rules = cleanRules(b.rules);
      if (!rules) return { ok: false, error: "Los porcentajes tienen que ser números enteros entre 1 y 90." };
      patch.rules = rules;
    }
  }
  return { ok: true, data: patch };
}

/** Deja solo las categorías que existen de verdad. */
export async function onlyExistingCategories(rules: RuleInput[]): Promise<RuleInput[]> {
  if (rules.length === 0) return rules;
  const rows = await prisma.storeCategory.findMany({ where: { id: { in: rules.map((r) => r.categoryId) } }, select: { id: true } });
  const ok = new Set(rows.map((r) => r.id));
  return rules.filter((r) => ok.has(r.categoryId));
}
