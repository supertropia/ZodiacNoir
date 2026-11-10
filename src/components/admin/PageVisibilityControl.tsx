"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PageKey, PageMode } from "@/lib/page-visibility-shared";

type Props = {
  pageKey: PageKey;
  pageLabel: string;
  initialMode: PageMode;
  /** Hora de apertura ya guardada, en hora de Buenos Aires, formato "AAAA-MM-DDTHH:mm" (o vacío). */
  initialPublishAt: string;
};

const OPTIONS: { value: PageMode; title: string; text: string }[] = [
  { value: "visible", title: "Visible", text: "Abierta para todo el público desde que guardas." },
  { value: "hidden", title: "Oculta", text: "El público ve «Próximamente». Tú sí la ves para revisarla." },
  { value: "scheduled", title: "Programar apertura", text: "Se abre sola en la fecha y hora que elijas." },
];

// Control del panel: deja una página visible, oculta o programada para abrirse a una hora exacta (hora de Buenos Aires).
export function PageVisibilityControl({ pageKey, pageLabel, initialMode, initialPublishAt }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<PageMode>(initialMode);
  const [publishAt, setPublishAt] = useState(initialPublishAt);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const onSave = async () => {
    if (loading) return;
    setError("");
    setSaved("");
    if (mode === "scheduled" && !publishAt) {
      setError("Elige la fecha y la hora de apertura.");
      return;
    }
    if (mode === "visible" && !window.confirm(`¿Publicar «${pageLabel}» ahora? Desde este momento el público podrá verla.`)) {
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/pages/visibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: pageKey, mode, publishAt: mode === "scheduled" ? publishAt : null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo guardar el cambio.");
      setSaved("Guardado ✓");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {OPTIONS.map((o) => (
          <label
            key={o.value}
            className={`cursor-pointer rounded-xl border p-4 transition ${
              mode === o.value ? "border-gold bg-gold/10" : "border-gold/25 hover:border-gold/50"
            }`}
          >
            <input
              type="radio"
              name={`mode-${pageKey}`}
              value={o.value}
              checked={mode === o.value}
              onChange={() => {
                setMode(o.value);
                setSaved("");
              }}
              className="sr-only"
            />
            <span className="block font-ui text-sm font-medium text-gold-pale">{o.title}</span>
            <span className="mt-1 block font-ui text-xs leading-relaxed text-gold-pale/75">{o.text}</span>
          </label>
        ))}
      </div>

      {mode === "scheduled" && (
        <div className="mt-4">
          <label htmlFor={`publishAt-${pageKey}`} className="block font-ui text-xs uppercase tracking-wide text-gold-dim">
            Fecha y hora de apertura (hora de Buenos Aires)
          </label>
          <input
            id={`publishAt-${pageKey}`}
            type="datetime-local"
            step={60}
            value={publishAt}
            onChange={(e) => {
              setPublishAt(e.target.value);
              setSaved("");
            }}
            className="focus-ring mt-1 rounded-xl border border-gold/30 bg-noir-bg/60 px-4 py-2.5 font-ui text-sm text-gold-pale"
          />
          <p className="mt-2 font-ui text-xs text-gold-dim">
            A esa hora exacta la página se abre sola y te llega un correo avisando que ya se publicó.
          </p>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onSave}
          disabled={loading}
          className="focus-ring shrink-0 rounded-full bg-gold px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-50"
        >
          {loading ? "Guardando…" : "Guardar"}
        </button>
        {saved && (
          <p role="status" className="font-ui text-xs text-gold">
            {saved}
          </p>
        )}
        {error && (
          <p role="alert" className="font-ui text-xs text-wine-bright">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
