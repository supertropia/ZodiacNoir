"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Botón para que las visitas de ESTE navegador no se cuenten en las estadísticas.
 * Sirve para cuando navegas por tu sitio sin haber iniciado sesión (ventana privada, celular,
 * otro navegador). Hay que activarlo una vez en cada equipo o navegador que uses.
 */
export function NoTrackToggle({ initialOn }: { initialOn: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initialOn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggle = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/no-track", { method: on ? "DELETE" : "POST" });
      if (!res.ok) throw new Error("No se pudo guardar el cambio.");
      setOn(!on);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el cambio.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-gold/20 bg-gold/5 p-4">
      <p className="font-ui text-sm text-gold-pale">
        {on ? (
          <>
            <span aria-hidden="true">✓ </span>
            <strong className="font-semibold text-gold">Este navegador no se cuenta</strong> en las estadísticas.
          </>
        ) : (
          <>Este navegador <strong className="font-semibold text-gold-pale">sí se cuenta</strong> cuando no has iniciado sesión.</>
        )}
      </p>
      <p className="mt-1 font-ui text-xs text-gold-dim">
        Con tu sesión de administradora iniciada nunca se cuentan tus visitas. Este botón sirve para las veces que entras sin iniciar
        sesión (ventana privada, celular u otro navegador): actívalo una vez en cada uno.
      </p>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        className="focus-ring mt-3 rounded-full border border-gold/50 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:bg-gold/10 disabled:opacity-50"
      >
        {busy ? "Guardando…" : on ? "Volver a contar este navegador" : "No contar este navegador"}
      </button>
      {error && (
        <p role="alert" className="mt-2 font-ui text-xs text-wine-bright">
          {error}
        </p>
      )}
    </div>
  );
}
