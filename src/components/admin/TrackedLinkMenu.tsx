"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SHAREABLE_SOURCES, buildTrackedUrl } from "@/lib/traffic-sources";

const PANEL_WIDTH = 288; // 18rem, igual que w-72
const EDGE = 12; // margen mínimo contra el borde de la pantalla
const SHORT_PREF_KEY = "zn-short-links";

// En pantallas angostas (celular) el panel es una hoja que sube desde abajo. En pantallas anchas es un
// menú junto al botón que se abre hacia la derecha y, si no hay lugar, se acomoda hacia la izquierda o hacia arriba.
type Placement =
  | { mode: "sheet" }
  | { mode: "pop"; left: number; top?: number; bottom?: number; maxHeight: number };

/**
 * Botón «Copiar link» con seguimiento. Al tocarlo se abre una lista de fuentes (YouTube, Instagram…):
 * eliges una y se copia el link de esta página con la fuente marcada, para que /admin/estadisticas
 * sepa de dónde llegó cada visita. Opcionalmente le pones un nombre de campaña (por ejemplo, el del video).
 * Con «Link corto» activado se copia un link propio y corto (zodiacnoirweb.com/l/abc123) que lleva a lo mismo.
 */
export function TrackedLinkMenu({ path, label = "Copiar link" }: { path: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [campaign, setCampaign] = useState("");
  const [short, setShort] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [placement, setPlacement] = useState<Placement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Recuerda si preferías el link corto o el largo.
  useEffect(() => {
    try {
      if (localStorage.getItem(SHORT_PREF_KEY) === "0") setShort(false);
    } catch {
      // sin almacenamiento
    }
  }, []);

  const toggleShort = (value: boolean) => {
    setShort(value);
    try {
      localStorage.setItem(SHORT_PREF_KEY, value ? "1" : "0");
    } catch {
      // sin almacenamiento
    }
  };

  const computePlacement = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw < 640) {
      setPlacement({ mode: "sheet" });
      return;
    }
    const rect = button.getBoundingClientRect();
    // Se abre hacia la derecha del botón; si se saldría de la pantalla, se alinea al borde derecho del botón.
    let left = rect.left;
    if (left + PANEL_WIDTH > vw - EDGE) left = Math.max(EDGE, rect.right - PANEL_WIDTH);
    const below = vh - rect.bottom - EDGE - 8;
    const above = rect.top - EDGE - 8;
    if (below < 300 && above > below) {
      setPlacement({ mode: "pop", left, bottom: vh - rect.top + 8, maxHeight: above });
    } else {
      setPlacement({ mode: "pop", left, top: rect.bottom + 8, maxHeight: Math.max(below, 220) });
    }
  }, []);

  useLayoutEffect(() => {
    if (open) computePlacement();
  }, [open, computePlacement]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onScroll = (event: Event) => {
      if (panelRef.current && event.target instanceof Node && panelRef.current.contains(event.target)) return;
      computePlacement();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", computePlacement);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", computePlacement);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, computePlacement]);

  // Devuelve el link a copiar. Si el link corto falla por cualquier motivo, se usa el largo (nunca te quedas sin link).
  const resolveUrl = async (key: string): Promise<{ url: string; fellBack: boolean }> => {
    const origin = window.location.origin;
    const longUrl = buildTrackedUrl(origin, path, key, campaign);
    if (!short || key === "sin-seguimiento") return { url: longUrl, fellBack: false };
    try {
      const res = await fetch("/api/admin/short-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, source: key, campaign }),
      });
      const data = (await res.json().catch(() => null)) as { code?: string } | null;
      if (!res.ok || !data?.code) throw new Error("sin código");
      return { url: `${origin}/l/${data.code}`, fellBack: false };
    } catch {
      return { url: longUrl, fellBack: true };
    }
  };

  const copy = async (key: string) => {
    if (busyKey) return;
    setBusyKey(key);
    setNotice("");
    const pending = resolveUrl(key);
    let result: { url: string; fellBack: boolean } | null = null;
    try {
      // Safari del celular solo deja copiar justo después de tocar; por eso se le entrega la copia "a futuro",
      // mientras se crea el link corto.
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        const item = new ClipboardItem({
          "text/plain": pending.then((r) => {
            result = r;
            return new Blob([r.url], { type: "text/plain" });
          }),
        });
        await navigator.clipboard.write([item]);
      } else {
        result = await pending;
        await navigator.clipboard.writeText(result.url);
      }
    } catch {
      const r = result ?? (await pending);
      try {
        await navigator.clipboard.writeText(r.url);
      } catch {
        window.prompt("Copia este link:", r.url);
      }
      result = r;
    }
    const done: { url: string; fellBack: boolean } = result ?? (await pending);
    setCopiedKey(key);
    if (done.fellBack) setNotice("No se pudo crear el link corto; se copió el link largo.");
    setBusyKey(null);
    setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 2000);
  };

  const itemClass =
    "focus-ring flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left font-ui text-sm text-gold-pale transition hover:bg-gold/10 disabled:opacity-60 sm:py-2";

  const stateText = (key: string) => (copiedKey === key ? "¡Copiado!" : busyKey === key ? "…" : "Copiar");

  const panelClass =
    placement?.mode === "sheet"
      ? "fixed inset-x-3 bottom-3 z-[60] max-h-[85vh] overflow-y-auto rounded-2xl border border-gold/30 bg-noir-bg p-4 shadow-2xl"
      : "fixed z-[60] overflow-y-auto rounded-xl border border-gold/30 bg-noir-bg p-3 shadow-xl";

  const panelStyle =
    placement?.mode === "pop"
      ? { left: placement.left, top: placement.top, bottom: placement.bottom, width: PANEL_WIDTH, maxHeight: placement.maxHeight }
      : undefined;

  const idSuffix = path.replace(/[^a-z0-9]/gi, "-");

  return (
    <div className="relative inline-block">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="true"
        className="focus-ring rounded-full border border-gold/40 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10"
      >
        {label} ▾
      </button>

      {open &&
        placement &&
        createPortal(
          <>
            {placement.mode === "sheet" && <div aria-hidden="true" className="fixed inset-0 z-[55] bg-black/50" />}
            <div
              ref={panelRef}
              role="group"
              aria-label="Elige dónde vas a compartir el link"
              className={panelClass}
              style={panelStyle}
            >
              <div className="flex items-center justify-between gap-3">
                <label className="block font-ui text-xs uppercase tracking-wide text-gold-dim" htmlFor={`campana-${idSuffix}`}>
                  Nombre de campaña (opcional)
                </label>
                {placement.mode === "sheet" && (
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Cerrar"
                    className="focus-ring -mr-1 rounded-full px-2 py-1 font-ui text-lg leading-none text-gold-dim hover:text-gold"
                  >
                    ×
                  </button>
                )}
              </div>
              <input
                id={`campana-${idSuffix}`}
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
                maxLength={60}
                placeholder="ej. video eclipse"
                className="mt-1 w-full rounded-lg border border-gold/30 bg-noir-surface px-3 py-2 font-ui text-base text-gold-pale placeholder:text-gold-dim/70 sm:text-sm"
              />
              <p className="mt-1 font-ui text-[11px] text-gold-dim">
                Sirve para distinguir, por ejemplo, dos videos de YouTube que llevan al mismo producto.
              </p>

              <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-lg border border-gold/20 px-3 py-2 font-ui text-sm text-gold-pale">
                <input
                  type="checkbox"
                  checked={short}
                  onChange={(e) => toggleShort(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-gold"
                />
                <span>
                  Link corto
                  <span className="block text-[11px] text-gold-dim">Se copia algo como zodiacnoirweb.com/l/abc123</span>
                </span>
              </label>

              <ul className="mt-3 space-y-0.5">
                {SHAREABLE_SOURCES.map((source, index) => (
                  <li key={source.key} className={index === 2 ? "mt-1 border-t border-gold/15 pt-1" : undefined}>
                    <button type="button" disabled={!!busyKey} onClick={() => copy(source.key)} className={itemClass}>
                      <span className={index < 2 ? "font-medium" : undefined}>Para {source.label}</span>
                      <span className="text-xs text-gold">{stateText(source.key)}</span>
                    </button>
                  </li>
                ))}
                <li className="mt-1 border-t border-gold/15 pt-1">
                  <button type="button" disabled={!!busyKey} onClick={() => copy("sin-seguimiento")} className={itemClass}>
                    <span>Sin seguimiento</span>
                    <span className="text-xs text-gold">{stateText("sin-seguimiento")}</span>
                  </button>
                </li>
              </ul>
              {notice && (
                <p role="status" className="mt-2 font-ui text-[11px] text-gold-dim">
                  {notice}
                </p>
              )}
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
