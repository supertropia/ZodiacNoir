"use client";

import { useState } from "react";

type Option = { slug: string; title: string };

/** Elegir qué producto ofrece por defecto el bloque «Siguiente paso» de los artículos y de las páginas de los signos. */
export function NextStepProductPicker({ products, current }: { products: Option[]; current: string | null }) {
  const [value, setValue] = useState(current ?? "");
  const [saved, setSaved] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/next-step-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: value || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
      setSaved(value);
      setMessage({ kind: "ok", text: value ? "Listo: ese producto es ahora el que ofrece el bloque." : "Listo: el bloque vuelve a ofrecer la Guía Astrológica 2027." });
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "No se pudo guardar." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl rounded-2xl border border-gold/30 bg-noir-surface/60 p-6">
      <label htmlFor="ns-product" className="mb-2 block font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale">
        Producto que ofrece el bloque
      </label>
      <select
        id="ns-product"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="focus-ring w-full rounded-xl border border-gold/40 bg-noir-bg px-4 py-3 font-ui text-sm text-gold-pale focus:border-gold"
      >
        <option value="">La Guía Astrológica 2027 (por defecto)</option>
        {products.map((p) => (
          <option key={p.slug} value={p.slug}>
            {p.title}
          </option>
        ))}
      </select>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={busy || value === saved}
          className="focus-ring rounded-full bg-gold px-6 py-3 font-ui text-xs font-bold uppercase tracking-wide text-noir-bg disabled:opacity-50"
        >
          {busy ? "Guardando…" : "Guardar"}
        </button>
        {message && (
          <p role="status" className={`font-ui text-sm ${message.kind === "ok" ? "text-gold-bright" : "text-wine-bright"}`}>
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}
