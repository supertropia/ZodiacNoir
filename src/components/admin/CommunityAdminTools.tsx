"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const inputClass =
  "focus-ring w-full rounded-xl border border-gold/40 bg-noir-bg px-4 py-3 font-ui text-sm text-gold-pale placeholder:text-gold-dim/70 focus:border-gold";
const btn =
  "focus-ring rounded-full border border-gold/50 px-3.5 py-1.5 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:bg-gold/10 disabled:opacity-40";

export function NewTopicForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [featured, setFeatured] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/community/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, featured }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo crear el tema.");
      setTitle("");
      setDescription("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear el tema.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border-2 border-gold/50 bg-noir-surface2/40 p-5">
      <h2 className="font-display text-xl text-gold-pale">Nuevo tema</h2>
      <input required className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: Noviembre · Mi mapa de sombras (ejercicio de arteterapia)" maxLength={120} aria-label="Título del tema" />
      <textarea rows={4} className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Explica el tema o el ejercicio que proponen este mes…" maxLength={2000} aria-label="Descripción del tema" />
      <label className="flex items-center gap-2 font-ui text-sm text-gold-pale">
        <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="h-4 w-4 accent-[#C9A24B]" />
        Destacarlo como «Tema del mes» (reemplaza al anterior)
      </label>
      {error && <p role="alert" className="font-ui text-sm text-wine-bright">{error}</p>}
      <button type="submit" disabled={busy} className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60">
        {busy ? "Creando…" : "Crear tema"}
      </button>
    </form>
  );
}

export function TopicActions({ id, title, featured }: { id: string; title: string; featured: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (init: RequestInit) => {
    setBusy(true);
    const res = await fetch(`/api/admin/community/topics/${id}`, { headers: { "Content-Type": "application/json" }, ...init });
    setBusy(false);
    if (res.ok) router.refresh();
    else alert("No se pudo completar la acción.");
  };
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} className={btn} onClick={() => run({ method: "PATCH", body: JSON.stringify({ featured: !featured }) })}>
        {featured ? "Quitar destacado" : "Destacar como tema del mes"}
      </button>
      <button
        type="button"
        disabled={busy}
        className="focus-ring rounded-full border border-wine/60 px-3.5 py-1.5 font-ui text-xs uppercase tracking-wide text-wine-bright transition hover:bg-wine/20 disabled:opacity-40"
        onClick={() => {
          if (confirm(`¿Eliminar el tema "${title}"? Sus publicaciones se conservan, pero quedan sin tema.`)) run({ method: "DELETE" });
        }}
      >
        Eliminar
      </button>
    </div>
  );
}

export function ModerateButtons({ type, id, hidden }: { type: "post" | "comment" | "article-comment"; id: string; hidden: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (action: "hide" | "show" | "delete") => {
    if (action === "delete" && !confirm("¿Eliminar definitivamente? Esta acción no se puede deshacer.")) return;
    setBusy(true);
    const res = await fetch("/api/admin/community/moderate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, id, action }),
    });
    setBusy(false);
    if (res.ok) router.refresh();
    else alert("No se pudo completar la acción.");
  };
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} className={btn} onClick={() => run(hidden ? "show" : "hide")}>
        {hidden ? "Volver a mostrar" : "Ocultar"}
      </button>
      <button type="button" disabled={busy} className="focus-ring rounded-full border border-wine/60 px-3.5 py-1.5 font-ui text-xs uppercase tracking-wide text-wine-bright transition hover:bg-wine/20 disabled:opacity-40" onClick={() => run("delete")}>
        Eliminar
      </button>
    </div>
  );
}
