"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const btn =
  "focus-ring rounded-full border border-gold/50 px-3 py-1.5 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:bg-gold/10 disabled:opacity-40";

export function ReadingServiceRowActions({
  id,
  name,
  slug,
  published,
  isFirst,
  isLast,
}: {
  id: string;
  name: string;
  slug: string;
  published: boolean;
  isFirst: boolean;
  isLast: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const call = async (init: RequestInit, failure: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/reading-services/${id}`, { headers: { "Content-Type": "application/json" }, ...init });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || failure);
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : failure);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label
        className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-1.5 font-ui text-sm transition ${
          published ? "border-gold bg-gold/15 text-gold-bright" : "border-gold/30 text-gold-pale/80 hover:border-gold/60"
        } ${busy ? "opacity-50" : ""}`}
      >
        <input
          type="checkbox"
          className="h-5 w-5 cursor-pointer accent-[#C8961B]"
          checked={published}
          disabled={busy}
          onChange={(e) =>
            call({ method: "PATCH", body: JSON.stringify({ published: e.target.checked }) }, "No se pudo cambiar.")
          }
        />
        Mostrar en el sitio
      </label>
      <button type="button" disabled={busy || isFirst} className={btn} aria-label={`Subir ${name}`} onClick={() => call({ method: "PATCH", body: JSON.stringify({ move: "up" }) }, "No se pudo mover.")}>▲</button>
      <button type="button" disabled={busy || isLast} className={btn} aria-label={`Bajar ${name}`} onClick={() => call({ method: "PATCH", body: JSON.stringify({ move: "down" }) }, "No se pudo mover.")}>▼</button>
      <Link href={`/lecturas?prueba=1&servicio=${encodeURIComponent(slug)}`} className={btn} title="Pide este servicio como una clienta, por USD 1. Solo lo ves tú.">
        Probar circuito
      </Link>
      <Link href={`/admin/lecturas/servicios/${id}`} className={btn}>Editar</Link>
      <button
        type="button"
        disabled={busy}
        className="focus-ring rounded-full border border-wine/60 px-3 py-1.5 font-ui text-xs uppercase tracking-wide text-wine-bright transition hover:bg-wine/20 disabled:opacity-40"
        onClick={() => {
          if (confirm(`¿Eliminar el servicio "${name}"? Esta acción no se puede deshacer.`)) call({ method: "DELETE" }, "No se pudo eliminar.");
        }}
      >
        Eliminar
      </button>
    </div>
  );
}
