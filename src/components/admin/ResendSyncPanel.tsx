"use client";

import { useState } from "react";

type Progress = { done: number; total: number; ok: number; failed: number; firstError: string; finished: boolean };

/** Pasa la lista de suscriptores a los Contactos de Resend y explica cómo conectar las bajas de vuelta. */
export function ResendSyncPanel({
  total,
  apiKeyReady,
  webhookReady,
}: {
  total: number;
  apiKeyReady: boolean;
  webhookReady: boolean;
}) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");

  const run = async () => {
    setRunning(true);
    setError("");
    let offset = 0;
    const acc: Progress = { done: 0, total, ok: 0, failed: 0, firstError: "", finished: false };
    setProgress({ ...acc });
    try {
      for (;;) {
        const res = await fetch("/api/admin/newsletter/resend-sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offset }),
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: number; failed?: number; firstError?: string; total?: number; nextOffset?: number; done?: boolean; error?: string }
          | null;
        if (!res.ok || !data) throw new Error(data?.error || `No se pudo continuar (código ${res.status}).`);
        acc.ok += data.ok ?? 0;
        acc.failed += data.failed ?? 0;
        acc.total = data.total ?? acc.total;
        acc.done = data.nextOffset ?? acc.done;
        if (!acc.firstError && data.firstError) acc.firstError = data.firstError;
        acc.finished = Boolean(data.done);
        setProgress({ ...acc });
        if (data.done) break;
        offset = data.nextOffset ?? offset + 25;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Se cortó la carga. Puedes volver a tocar el botón: sigue sin duplicar nada.");
    } finally {
      setRunning(false);
    }
  };

  const percent = progress && progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0;

  return (
    <section aria-labelledby="resend-sync" className="mb-10 rounded-2xl border-2 border-gold/60 bg-noir-surface2/40 p-6">
      <p className="font-ui text-xs font-semibold uppercase tracking-widest text-gold">Resend</p>
      <h2 id="resend-sync" className="mt-1 font-display text-2xl text-gold-pale">
        Contactos y bajas sincronizados
      </h2>
      <p className="mt-2 max-w-3xl font-ui text-sm leading-relaxed text-gold-pale/85">
        Los suscriptores nuevos pasan solos a Resend, y cuando alguien se da de baja desde el sitio también queda dado de baja
        allá. Con el botón de abajo pasas de una vez los que ya tenías. Se puede tocar las veces que quieras: no duplica nada.
      </p>

      <ul className="mt-4 space-y-1.5 font-ui text-sm">
        <li className={apiKeyReady ? "text-gold-pale" : "text-wine-bright"}>
          {apiKeyReady ? "✓" : "✗"} Clave de Resend (<code>RESEND_API_KEY</code>) {apiKeyReady ? "cargada" : "sin cargar en Vercel"}
        </li>
        <li className={webhookReady ? "text-gold-pale" : "text-gold-dim"}>
          {webhookReady ? "✓" : "○"} Aviso de bajas desde Resend (<code>RESEND_WEBHOOK_SECRET</code>){" "}
          {webhookReady ? "cargado" : "sin cargar: las bajas hechas en Resend todavía no llegan al sitio"}
        </li>
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={run}
          disabled={running || !apiKeyReady || total === 0}
          className="focus-ring rounded-full bg-gold px-7 py-3 font-ui text-sm font-semibold uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-50"
        >
          {running ? "Pasando…" : "Pasar a Resend los que faltan"}
        </button>
        <span className="font-ui text-sm text-gold-dim">{total} suscriptores en el sitio</span>
      </div>

      {progress && (
        <div className="mt-5" role="status">
          <div className="h-2 overflow-hidden rounded-full bg-gold/20">
            <div className="h-2 rounded-full bg-gold transition-all" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-2 font-ui text-sm text-gold-pale">
            {progress.finished ? "Listo. " : ""}
            {progress.done} de {progress.total} revisados · {progress.ok} pasados bien
            {progress.failed > 0 ? ` · ${progress.failed} con error` : ""}
          </p>
          {progress.firstError && <p className="mt-1 font-ui text-sm text-wine-bright">Primer error: {progress.firstError}</p>}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 font-ui text-sm text-wine-bright">
          {error}
        </p>
      )}
    </section>
  );
}
