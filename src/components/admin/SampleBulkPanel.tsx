"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export type SampleRow = {
  id: string;
  /** Nombre a mostrar (para un diseño: «Colección · diseño»). */
  label: string;
  published: boolean;
  /** Tiene el PDF completo cargado (hace falta para recortar la muestra). */
  hasFull: boolean;
  /** Ya tiene una muestra gratis cargada. */
  hasSample: boolean;
};

type RowState = { kind: "working" } | { kind: "ok"; text: string } | { kind: "error"; text: string };

/**
 * Arma las muestras gratis de todos los productos de una vez: para cada producto con PDF completo recorta unas 10 páginas
 * (portada, las 2 siguientes y el resto repartidas) y las deja como muestra. La misma muestra se envía por correo y se ve
 * en «Ver cómo es por dentro». Por defecto no toca las muestras que ya existen.
 */
export function SampleBulkPanel({ rows }: { rows: SampleRow[] }) {
  const router = useRouter();
  const [overwrite, setOverwrite] = useState(false);
  const [running, setRunning] = useState(false);
  const [states, setStates] = useState<Record<string, RowState>>({});
  const [summary, setSummary] = useState("");
  const stopRef = useRef(false);

  const withFull = rows.filter((r) => r.hasFull);
  const withoutFull = rows.filter((r) => !r.hasFull);
  const withSample = withFull.filter((r) => r.hasSample).length;
  const targets = withFull.filter((r) => overwrite || !r.hasSample);

  const run = async () => {
    if (running || targets.length === 0) return;
    if (overwrite && !window.confirm("Se van a rehacer también las muestras que ya tienen. ¿Seguimos?")) return;
    stopRef.current = false;
    setRunning(true);
    setSummary("");
    setStates({});
    let done = 0;
    let failed = 0;
    for (const row of targets) {
      if (stopRef.current) break;
      setStates((s) => ({ ...s, [row.id]: { kind: "working" } }));
      try {
        const res = await fetch(`/api/admin/products/${row.id}/sample`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ auto: true }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "No se pudo armar la muestra.");
        done += 1;
        setStates((s) => ({ ...s, [row.id]: { kind: "ok", text: `${data.pages} de ${data.total} páginas (${data.which})` } }));
      } catch (err) {
        failed += 1;
        setStates((s) => ({ ...s, [row.id]: { kind: "error", text: err instanceof Error ? err.message : "No se pudo armar la muestra." } }));
      }
    }
    setRunning(false);
    setSummary(
      `${stopRef.current ? "Detenido. " : ""}Muestras armadas: ${done}.${failed > 0 ? ` Con error: ${failed} (puedes volver a intentar solo esas).` : ""}`
    );
    router.refresh();
  };

  const btn =
    "focus-ring cursor-pointer whitespace-nowrap rounded-full border border-gold/40 px-5 py-2.5 font-ui text-sm text-gold transition hover:bg-gold/10 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <section className="mb-8 rounded-xl border border-gold/15 bg-noir-surface/40 p-5">
      <h2 className="font-display text-lg text-gold-pale">Muestras gratis de todos los productos</h2>
      <p className="mt-1 font-ui text-sm text-gold-pale/85">
        Con un solo botón el sistema recorta unas 10 páginas del PDF completo de cada producto (la portada, las 2 siguientes y el resto
        repartidas) y las deja como muestra. Esa misma muestra se ve en el botón «Ver cómo es por dentro» de la ficha y se envía por correo
        a quien la pide.
      </p>
      <p className="mt-2 font-ui text-xs text-gold-dim">
        {withFull.length} {withFull.length === 1 ? "producto tiene" : "productos tienen"} el PDF completo cargado · {withSample} ya{" "}
        {withSample === 1 ? "tiene" : "tienen"} muestra · {withoutFull.length} sin PDF completo.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="button" onClick={run} disabled={running || targets.length === 0} className={btn}>
          {running ? "Armando muestras…" : targets.length === 0 ? "No hay muestras por armar" : `Armar ${targets.length} ${targets.length === 1 ? "muestra" : "muestras"}`}
        </button>
        {running && (
          <button type="button" onClick={() => (stopRef.current = true)} className={btn}>
            Detener
          </button>
        )}
        <label className="flex cursor-pointer items-center gap-2 font-ui text-sm text-gold-pale">
          <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} disabled={running} />
          Rehacer también las que ya tienen muestra
        </label>
      </div>

      {summary && (
        <p role="status" className="mt-4 rounded-xl border border-green-800/50 bg-green-900/20 px-4 py-3 font-ui text-sm text-green-300">
          {summary}
        </p>
      )}

      {Object.keys(states).length > 0 && (
        <ul className="mt-4 space-y-1 font-ui text-sm">
          {targets.map((row) => {
            const st = states[row.id];
            if (!st) return null;
            return (
              <li key={row.id} className={st.kind === "error" ? "text-wine-bright" : st.kind === "ok" ? "text-green-300" : "text-gold-pale"}>
                {st.kind === "working" ? "⏳" : st.kind === "ok" ? "✔" : "✖"} {row.label}
                {st.kind === "working" ? " · armando…" : ` · ${st.text}`}
              </li>
            );
          })}
        </ul>
      )}

      {withoutFull.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer font-ui text-sm text-gold">
            Productos sin PDF completo ({withoutFull.length}): no se les puede armar la muestra solos
          </summary>
          <p className="mt-2 font-ui text-xs text-gold-dim">
            Para estos, sube el PDF completo al editar el producto y vuelve aquí, o sube una muestra ya armada en su ficha del panel.
            Mientras tanto, un diseño sin muestra propia muestra «Ver cómo es por dentro» con la de otro diseño de su misma colección.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 font-ui text-sm text-gold-pale">
            {withoutFull.map((r) => (
              <li key={r.id}>
                {r.label}
                {!r.published && <span className="text-gold-dim"> (borrador)</span>}
                {r.hasSample && <span className="text-gold-dim"> · ya tiene muestra subida a mano</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
