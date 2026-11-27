"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { STORE_THEMES, THEME_OVERRIDE_CSS, getStoreTheme, themeContainerStyle, type StoreTheme } from "@/lib/store-themes";
import type { StoreThemeSetting } from "@/lib/store-theme-settings";
import { formatAdminDate, isoToLocalInput, localInputToIso } from "@/lib/datetime-local";

const inputClass =
  "w-full rounded-lg border border-gold/25 bg-transparent px-4 py-2.5 font-ui text-sm text-gold-pale placeholder:text-gold-dim/60 focus:border-gold focus:outline-none";
const labelClass = "mb-1.5 block font-ui text-xs uppercase tracking-wide text-gold-dim";
const hintClass = "mt-1.5 font-ui text-xs text-gold-dim";

/** Miniatura de cómo se vería la tienda con una plantilla: fondo, adornos, una tarjeta con descuento y un botón. */
function ThemePreview({ theme }: { theme: StoreTheme }) {
  const c = theme.colors;
  return (
    <div className="overflow-hidden rounded-xl border" style={{ ...themeContainerStyle(theme), borderColor: c.line }}>
      <div aria-hidden="true" className="h-2 w-full" style={{ background: theme.strip }} />
      <div className="p-3">
        <div className="rounded-lg border p-2.5" style={{ backgroundColor: c.surface, borderColor: c.line }}>
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase" style={{ backgroundColor: c.gold, color: theme.onGold }}>
              −30%
            </span>
            <span className="text-[10px]" style={{ color: c.dim }}>
              <span className="line-through">USD 10</span> <b style={{ color: c.pale }}>USD 7</b>
            </span>
          </div>
          <p className="mt-2 text-xs font-bold leading-tight" style={{ color: c.pale }}>
            Agenda astrológica
          </p>
          <p className="mt-0.5 text-[10px]" style={{ color: theme.accentText }}>
            Ver descripción →
          </p>
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          <span className="rounded-full px-3 py-1 text-[10px] font-bold uppercase" style={{ backgroundColor: c.gold, color: theme.onGold }}>
            Botón
          </span>
          <span className="text-[10px]" style={{ color: c.dim }}>
            Texto secundario
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Elige la plantilla de temporada de la tienda. Se puede dejar sin fechas (se aplica ya y se queda hasta que la quites)
 * o con fecha de inicio y fin para que se encienda y se apague sola.
 */
export function CampaignThemePicker({ setting, liveNow }: { setting: StoreThemeSetting; liveNow: boolean }) {
  const router = useRouter();
  const [selected, setSelected] = useState(setting.themeId);
  const [startsAt, setStartsAt] = useState(isoToLocalInput(setting.startsAt));
  const [endsAt, setEndsAt] = useState(isoToLocalInput(setting.endsAt));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const saved = getStoreTheme(setting.themeId);
  const dirty =
    selected !== setting.themeId ||
    localInputToIso(startsAt) !== (setting.startsAt ?? "") ||
    localInputToIso(endsAt) !== (setting.endsAt ?? "");

  const save = async (themeId: string) => {
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/store-theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          themeId,
          startsAt: themeId ? localInputToIso(startsAt) : "",
          endsAt: themeId ? localInputToIso(endsAt) : "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo guardar.");
      if (!themeId) {
        setSelected("");
        setStartsAt("");
        setEndsAt("");
      }
      setNotice(themeId ? "Plantilla guardada." : "Listo: la tienda volvió a su diseño normal.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <style dangerouslySetInnerHTML={{ __html: THEME_OVERRIDE_CSS }} />

      <div className="rounded-xl border border-gold/25 bg-noir-surface/40 p-5">
        <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Estado de la tienda</p>
        <p className="mt-1 flex items-center gap-2 font-display text-xl text-gold-pale">
          <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 rounded-full ${liveNow ? "bg-green-500" : "bg-gold-dim/60"}`} />
          {saved && liveNow
            ? `Usando la plantilla «${saved.name}»`
            : saved
              ? `«${saved.name}» está programada, todavía no se aplica o ya terminó`
              : "Diseño normal (sin plantilla)"}
        </p>
        {saved && (setting.startsAt || setting.endsAt) && (
          <p className={hintClass}>
            {setting.startsAt ? `Desde el ${formatAdminDate(setting.startsAt)}` : "Desde ya"}
            {setting.endsAt ? ` hasta el ${formatAdminDate(setting.endsAt)}` : ", sin fecha de fin"} (hora de Argentina).
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-wine/50 bg-wine/10 px-4 py-3 font-ui text-sm text-wine-bright">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg border border-green-800/50 bg-green-900/20 px-4 py-3 font-ui text-sm text-green-300">
          {notice}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <button
          type="button"
          onClick={() => setSelected("")}
          aria-pressed={selected === ""}
          className={`focus-ring rounded-xl border p-4 text-left transition ${
            selected === "" ? "border-gold bg-gold/10 ring-2 ring-gold/40" : "border-gold/25 hover:border-gold/60"
          }`}
        >
          <p className="font-display text-base text-gold-pale">Sin plantilla</p>
          <p className="mt-1 font-ui text-xs text-gold-dim">El diseño normal de Zodiac Noir (paleta Cálida).</p>
        </button>
        {STORE_THEMES.map((theme) => (
          <div key={theme.id} className="flex flex-col">
            <button
              type="button"
              onClick={() => setSelected(theme.id)}
              aria-pressed={selected === theme.id}
              className={`focus-ring flex-1 rounded-xl border p-3 text-left transition ${
                selected === theme.id ? "border-gold bg-gold/10 ring-2 ring-gold/40" : "border-gold/25 hover:border-gold/60"
              }`}
            >
              <ThemePreview theme={theme} />
              <p className="mt-3 font-display text-base text-gold-pale">
                {theme.name}
                {setting.themeId === theme.id && <span className="ml-2 font-ui text-[11px] uppercase text-gold">· guardada</span>}
              </p>
              <p className="mt-0.5 font-ui text-xs text-gold-dim">{theme.occasion}</p>
            </button>
            {/* Abre la tienda real con esta plantilla, en otra pestaña. Solo la ve la administradora. */}
            <a
              href={`/tienda?vista=t:${theme.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring mt-2 text-center font-ui text-xs uppercase tracking-wide text-gold-pale underline decoration-gold decoration-2 underline-offset-4 hover:text-gold"
            >
              Ver la tienda completa →
            </a>
          </div>
        ))}
      </div>

      {selected && (
        <div className="space-y-4 rounded-xl border border-gold/15 p-5">
          <p className="font-display text-sm text-gold-pale">Fechas (opcional)</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="theme-start">Empieza</label>
              <input id="theme-start" type="datetime-local" className={inputClass} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="theme-end">Termina</label>
              <input id="theme-end" type="datetime-local" className={inputClass} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            </div>
          </div>
          <p className={hintClass}>
            Si dejas las fechas vacías, la plantilla se aplica apenas la guardes y se queda hasta que la quites. Con fecha de fin, la
            tienda vuelve sola a su diseño normal cuando pasa ese momento. Las horas son las de tu computadora.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={saving || (!dirty && selected !== "")}
          onClick={() => save(selected)}
          className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
        >
          {saving ? "Guardando…" : selected ? "Aplicar plantilla" : "Volver al diseño normal"}
        </button>
        {dirty && !saving && <span className="font-ui text-xs text-gold-pale">Hay cambios sin guardar.</span>}
      </div>
    </div>
  );
}
