"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { STORE_THEMES, getStoreTheme } from "@/lib/store-themes";
import { formatAdminDate, isoToLocalInput, localInputToIso } from "@/lib/datetime-local";
import type { EventState } from "@/lib/campaign-event";

export type CalendarEvent = {
  id: string;
  name: string;
  themeId: string;
  startsAt: string;
  endsAt: string;
  armed: boolean;
  headline: string | null;
  subline: string | null;
  state: EventState;
  /** Porcentajes propios del evento (vacío = usa los generales). */
  rules: { categoryId: string; percent: number }[];
};

export type CategoryOption = { id: string; label: string };
type Rule = { categoryId: string; percent: number };

const inputClass =
  "w-full rounded-lg border border-gold/25 bg-transparent px-3 py-2 font-ui text-sm text-gold-pale placeholder:text-gold-dim/60 focus:border-gold focus:outline-none";
const labelClass = "mb-1 block font-ui text-xs uppercase tracking-wide text-gold-dim";
const primaryBtn =
  "focus-ring rounded-full bg-gold px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-50";
const ghostBtn =
  "focus-ring rounded-full border border-gold/50 px-5 py-2.5 font-ui text-sm uppercase tracking-wide text-gold-pale transition hover:bg-gold/10 disabled:opacity-50";
const stopBtn =
  "focus-ring rounded-full bg-red-700 px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-white transition hover:bg-red-600 disabled:opacity-50";

async function send(url: string, method: string, body?: unknown): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { ok: false, error: typeof data.error === "string" ? data.error : "No se pudo completar la acción." };
    return { ok: true, data };
  } catch {
    return { ok: false, error: "No hay conexión. Prueba de nuevo." };
  }
}

function rulesToState(rules: Rule[]): Record<string, string> {
  const state: Record<string, string> = {};
  for (const r of rules) state[r.categoryId] = String(r.percent);
  return state;
}

function stateToRules(state: Record<string, string>): { rules: Rule[] } | { error: string } {
  const rules: Rule[] = [];
  for (const [categoryId, raw] of Object.entries(state)) {
    const text = raw.trim().replace(",", ".");
    if (!text) continue;
    const percent = Number(text);
    if (!Number.isFinite(percent) || percent < 0 || percent > 90 || Math.round(percent) !== percent) {
      return { error: "Los porcentajes tienen que ser números enteros entre 0 y 90 (0 = sin descuento)." };
    }
    if (percent > 0) rules.push({ categoryId, percent });
  }
  return { rules };
}

/** Una fila por categoría con su porcentaje. */
function RulesEditor({
  categories,
  values,
  onChange,
}: {
  categories: CategoryOption[];
  values: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}) {
  if (categories.length === 0) {
    return <p className="font-ui text-sm text-gold-dim">Todavía no hay categorías. Créalas en Panel → Categorías.</p>;
  }
  return (
    <ul className="grid gap-2.5 sm:grid-cols-2">
      {categories.map((c) => (
        <li key={c.id} className="flex items-center justify-between gap-3 rounded-lg border border-gold/20 px-3 py-2">
          <label htmlFor={`pct-${c.id}-${categories.length}`} className="font-ui text-sm text-gold-pale">
            {c.label}
          </label>
          <span className="flex items-center gap-1.5">
            <input
              id={`pct-${c.id}-${categories.length}`}
              type="number"
              inputMode="numeric"
              min={0}
              max={90}
              step={1}
              value={values[c.id] ?? ""}
              onChange={(e) => onChange({ ...values, [c.id]: e.target.value })}
              placeholder="0"
              className="w-20 rounded-lg border border-gold/25 bg-transparent px-2 py-1.5 text-right font-ui text-sm text-gold-pale focus:border-gold focus:outline-none"
            />
            <span className="font-ui text-sm text-gold-dim">%</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const STATE_LABEL: Record<EventState, { text: string; cls: string }> = {
  off: { text: "Sin armar", cls: "border-gold/30 text-gold-dim" },
  scheduled: { text: "Armado · todavía no empezó", cls: "border-sky-400/50 bg-sky-500/10 text-sky-300" },
  active: { text: "ENCENDIDO ahora", cls: "border-emerald-400/60 bg-emerald-500/15 text-emerald-300" },
  ended: { text: "Terminado", cls: "border-gold/20 text-gold-dim" },
};

function EventCard({
  event,
  categories,
  defaults,
}: {
  event: CalendarEvent;
  categories: CategoryOption[];
  defaults: Rule[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(event.name);
  const [themeId, setThemeId] = useState(event.themeId);
  const [startsAt, setStartsAt] = useState(isoToLocalInput(event.startsAt));
  const [endsAt, setEndsAt] = useState(isoToLocalInput(event.endsAt));
  const [headline, setHeadline] = useState(event.headline ?? "");
  const [subline, setSubline] = useState(event.subline ?? "");
  const [ownRules, setOwnRules] = useState(event.rules.length > 0);
  const [rules, setRules] = useState<Record<string, string>>(rulesToState(event.rules.length > 0 ? event.rules : defaults));

  const theme = getStoreTheme(themeId);
  const label = STATE_LABEL[event.state];
  const labelById = new Map(categories.map((c) => [c.id, c.label]));
  const inUse = event.rules.length > 0 ? event.rules : defaults;
  const summary = inUse
    .filter((r) => labelById.has(r.categoryId))
    .sort((a, b) => b.percent - a.percent)
    .map((r) => `${labelById.get(r.categoryId)} ${r.percent} %`)
    .join(" · ");

  async function setArmed(armed: boolean) {
    setBusy(true);
    setError("");
    setNotice("");
    const result = await send(`/api/admin/campaign-events/${event.id}`, "PATCH", { armed });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    router.refresh();
  }

  async function save() {
    setError("");
    setNotice("");
    const startIso = localInputToIso(startsAt);
    const endIso = localInputToIso(endsAt);
    if (!startIso || !endIso) return setError("Completa las fechas de inicio y de fin.");
    let rulesPayload: Rule[] | null = null;
    if (ownRules) {
      const parsed = stateToRules(rules);
      if ("error" in parsed) return setError(parsed.error);
      rulesPayload = parsed.rules.length > 0 ? parsed.rules : null;
    }
    setBusy(true);
    const result = await send(`/api/admin/campaign-events/${event.id}`, "PATCH", {
      name,
      themeId,
      startsAt: startIso,
      endsAt: endIso,
      headline: headline.trim() || null,
      subline: subline.trim() || null,
      rules: rulesPayload,
    });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setNotice("Cambios guardados.");
    router.refresh();
  }

  async function remove() {
    if (!window.confirm(`¿Borrar el evento «${event.name}»? Esto no borra productos ni descuentos de otros eventos.`)) return;
    setBusy(true);
    const result = await send(`/api/admin/campaign-events/${event.id}`, "DELETE");
    setBusy(false);
    if (!result.ok) return setError(result.error);
    router.refresh();
  }

  const running = event.armed && (event.state === "active" || event.state === "scheduled");

  return (
    <li className="rounded-2xl border border-gold/25 bg-noir-surface/40 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl text-gold-pale">{event.name}</h3>
          <p className="mt-1 font-ui text-xs text-gold-dim">
            Del {formatAdminDate(event.startsAt)} al {formatAdminDate(event.endsAt)} · Plantilla: {theme?.name ?? "—"}
          </p>
          <p className="mt-1 font-ui text-xs text-gold-dim">
            Descuentos: {summary || "ninguno todavía (completa los porcentajes por categoría de arriba)"}
          </p>
        </div>
        <span className={`rounded-full border px-3 py-1 font-ui text-xs font-medium uppercase tracking-wide ${label.cls}`}>{label.text}</span>
      </div>

      {event.state !== "ended" && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-full border border-gold/40 px-4 py-2 font-ui text-sm text-gold-pale">
            <input
              type="checkbox"
              checked={event.armed}
              disabled={busy}
              onChange={(e) => setArmed(e.target.checked)}
              className="h-5 w-5 accent-[#c9a24d]"
            />
            Armar este evento (se enciende solo en la fecha de inicio)
          </label>
          {running && (
            <button type="button" onClick={() => setArmed(false)} disabled={busy} className={stopBtn}>
              Detener ahora
            </button>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <a href={`/tienda?vista=e:${event.id}`} target="_blank" rel="noopener noreferrer" className={ghostBtn}>
          Ver cómo queda
        </a>
        <button type="button" onClick={() => setOpen(!open)} className={ghostBtn} aria-expanded={open}>
          {open ? "Cerrar ajustes" : "Ajustar fechas y detalles"}
        </button>
      </div>

      {open && (
        <div className="mt-5 space-y-5 border-t border-gold/15 pt-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor={`n-${event.id}`}>Nombre</label>
              <input id={`n-${event.id}`} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            </div>
            <div>
              <label className={labelClass} htmlFor={`t-${event.id}`}>Plantilla de diseño</label>
              <select id={`t-${event.id}`} className={inputClass} value={themeId} onChange={(e) => setThemeId(e.target.value)}>
                {STORE_THEMES.map((t) => (
                  <option key={t.id} value={t.id} className="text-black">{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor={`s-${event.id}`}>Empieza</label>
              <input id={`s-${event.id}`} type="datetime-local" className={inputClass} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor={`e-${event.id}`}>Termina</label>
              <input id={`e-${event.id}`} type="datetime-local" className={inputClass} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor={`h-${event.id}`}>Título del banner (opcional)</label>
              <input id={`h-${event.id}`} className={inputClass} value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={80} placeholder={event.name} />
            </div>
            <div>
              <label className={labelClass} htmlFor={`b-${event.id}`}>Frase del banner (opcional)</label>
              <input id={`b-${event.id}`} className={inputClass} value={subline} onChange={(e) => setSubline(e.target.value)} maxLength={160} placeholder="Se arma sola con el porcentaje más alto" />
            </div>
          </div>
          <p className="font-ui text-xs text-gold-dim">Las fechas son las de tu computadora (Argentina). Si las dejas como están, el banner arma el texto solo.</p>

          <div>
            <label className="flex cursor-pointer items-center gap-2.5 font-ui text-sm text-gold-pale">
              <input type="checkbox" checked={ownRules} onChange={(e) => setOwnRules(e.target.checked)} className="h-4 w-4 accent-[#c9a24d]" />
              Usar porcentajes propios para este evento (si no, usa los generales)
            </label>
            {ownRules && (
              <div className="mt-3">
                <RulesEditor categories={categories} values={rules} onChange={setRules} />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={save} disabled={busy} className={primaryBtn}>
              {busy ? "Guardando…" : "Guardar cambios"}
            </button>
            <button type="button" onClick={remove} disabled={busy} className={ghostBtn}>
              Borrar evento
            </button>
          </div>
        </div>
      )}

      {error && <p role="alert" className="mt-3 font-ui text-sm text-red-400">{error}</p>}
      {notice && <p role="status" className="mt-3 font-ui text-sm text-emerald-400">{notice}</p>}
    </li>
  );
}

/**
 * Calendario de campañas: porcentajes generales por categoría, lista de eventos con su casilla «Armar»,
 * botón «Detener ahora» y «Ver cómo queda» (vista previa privada de la tienda).
 */
export function CampaignCalendar({
  events,
  defaults,
  categories,
}: {
  events: CalendarEvent[];
  defaults: Rule[];
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(rulesToState(defaults));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTheme, setNewTheme] = useState(STORE_THEMES[0]?.id ?? "");
  const [newStart, setNewStart] = useState("");
  const [newEnd, setNewEnd] = useState("");

  async function saveDefaults() {
    setError("");
    setNotice("");
    const parsed = stateToRules(values);
    if ("error" in parsed) return setError(parsed.error);
    setBusy(true);
    const result = await send("/api/admin/campaign-events", "PUT", { rules: parsed.rules });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setNotice("Porcentajes guardados. Se usan en todos los eventos que no tengan porcentajes propios.");
    router.refresh();
  }

  async function seed() {
    setError("");
    setNotice("");
    setBusy(true);
    const result = await send("/api/admin/campaign-events", "POST", { action: "seed" });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    const created = typeof result.data.created === "number" ? result.data.created : 0;
    setNotice(created > 0 ? `Listo: se cargaron ${created} eventos.` : "El calendario ya estaba cargado.");
    router.refresh();
  }

  async function create() {
    setError("");
    setNotice("");
    const startIso = localInputToIso(newStart);
    const endIso = localInputToIso(newEnd);
    if (!startIso || !endIso) return setError("Completa las fechas de inicio y de fin.");
    setBusy(true);
    const result = await send("/api/admin/campaign-events", "POST", { action: "create", name: newName, themeId: newTheme, startsAt: startIso, endsAt: endIso });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setNewName("");
    setNewStart("");
    setNewEnd("");
    setShowCreate(false);
    setNotice("Evento creado.");
    router.refresh();
  }

  return (
    <div className="space-y-12">
      <section aria-labelledby="cal-porcentajes">
        <h2 id="cal-porcentajes" className="font-display text-2xl text-gold-pale">1. Porcentajes por categoría</h2>
        <p className="mb-4 mt-1 max-w-3xl font-ui text-sm text-gold-dim">
          Escribe cuánto descuento lleva cada categoría cuando hay un evento encendido (0 o vacío = sin descuento). Se aplica solo a todos los
          productos de esa categoría, también a los que cargues después. Una subcategoría sin porcentaje propio usa el de su categoría principal.
          Si un producto ya tiene un descuento propio vigente (Panel → Campañas), ese manda.
        </p>
        <RulesEditor categories={categories} values={values} onChange={setValues} />
        <div className="mt-4">
          <button type="button" onClick={saveDefaults} disabled={busy} className={primaryBtn}>
            Guardar porcentajes
          </button>
        </div>
      </section>

      <section aria-labelledby="cal-eventos">
        <h2 id="cal-eventos" className="font-display text-2xl text-gold-pale">2. Eventos del calendario</h2>
        <p className="mb-4 mt-1 max-w-3xl font-ui text-sm text-gold-dim">
          Una semana antes de cada fecha, marca la casilla «Armar». El evento se enciende solo cuando empieza (plantilla, banner y descuentos) y se
          apaga solo cuando termina. Si quieres cortarlo antes, toca «Detener ahora»: se apaga al instante. Con «Ver cómo queda» abres la tienda real
          con ese evento puesto; solo la ves tú.
        </p>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={seed} disabled={busy} className={primaryBtn}>
            Cargar calendario 2026 y 2027
          </button>
          <button type="button" onClick={() => setShowCreate(!showCreate)} className={ghostBtn} aria-expanded={showCreate}>
            Crear un evento propio
          </button>
        </div>

        {showCreate && (
          <div className="mb-6 grid gap-4 rounded-2xl border border-gold/25 p-5 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="new-name">Nombre</label>
              <input id="new-name" className={inputClass} value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={60} placeholder="Por ejemplo, Aniversario" />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-theme">Plantilla de diseño</label>
              <select id="new-theme" className={inputClass} value={newTheme} onChange={(e) => setNewTheme(e.target.value)}>
                {STORE_THEMES.map((t) => (
                  <option key={t.id} value={t.id} className="text-black">{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="new-start">Empieza</label>
              <input id="new-start" type="datetime-local" className={inputClass} value={newStart} onChange={(e) => setNewStart(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-end">Termina</label>
              <input id="new-end" type="datetime-local" className={inputClass} value={newEnd} onChange={(e) => setNewEnd(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <button type="button" onClick={create} disabled={busy} className={primaryBtn}>
                Crear evento
              </button>
            </div>
          </div>
        )}

        {events.length === 0 ? (
          <p className="rounded-xl border border-gold/20 p-5 font-ui text-sm text-gold-dim">
            Todavía no hay eventos. Toca «Cargar calendario 2026 y 2027» para traer Black Friday, Navidad, San Valentín y los demás.
          </p>
        ) : (
          <ul className="space-y-4">
            {events.map((event) => (
              <EventCard key={event.id} event={event} categories={categories} defaults={defaults} />
            ))}
          </ul>
        )}
      </section>

      {error && <p role="alert" className="font-ui text-sm text-red-400">{error}</p>}
      {notice && <p role="status" className="font-ui text-sm text-emerald-400">{notice}</p>}
    </div>
  );
}
