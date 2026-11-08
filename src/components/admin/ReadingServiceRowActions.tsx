"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const btn =
  "focus-ring rounded-full border border-gold/50 px-3 py-1.5 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:bg-gold/10 disabled:opacity-40";

export function ReadingServiceRowActions({
  id,
  name,
  published,
  isFirst,
  isLast,
}: {
  id: string;
  name: string;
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
      <button type="button" disabled={busy || isFirst} className={btn} aria-label={`Subir ${name}`} onClick={() => call({ method: "PATCH", body: JSON.stringify({ move: "up" }) }, "No se pudo mover.")}>▲</button>
      <button type="button" disabled={busy || isLast} className={btn} aria-label={`Bajar ${name}`} onClick={() => call({ method: "PATCH", body: JSON.stringify({ move: "down" }) }, "No se pudo mover.")}>▼</button>
      <button type="button" disabled={busy} className={btn} onClick={() => call({ method: "PATCH", body: JSON.stringify({ published: !published }) }, "No se pudo cambiar.")}>
        {published ? "Ocultar" : "Publicar"}
      </button>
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
