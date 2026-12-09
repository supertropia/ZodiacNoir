"use client";

import { useState } from "react";

type Change = { kind: string; id: string; name: string; field: string; before: string; after: string };
type Result = { applied: boolean; count: number; changes: Change[] };

const FIELD_LABEL: Record<string, string> = {
  name: "Nombre",
  eyebrow: "Frase de arriba",
  summary: "Resumen",
  description: "Descripción",
  idealFor: "Ideal para",
  cta: "Texto del botón",
  pdfNote: "Nota del PDF",
  metaTitle: "Título para Google",
  metaDescription: "Descripción para Google",
  includes: "Qué incluye",
  faq: "Preguntas frecuentes",
  title: "Título",
  audienceText: "Para quién es",
  variantLabel: "Nombre del diseño",
  contentHighlights: "Contenido destacado",
  benefits: "Beneficios",
};

// Muestra primero lo que se corregiría y, solo al confirmar, lo guarda.
export function TextFixesPanel() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const run = async (apply: boolean) => {
    if (loading) return;
    setLoading(true);
    setMessage("");
    setIsError(false);
    try {
      const res = await fetch("/api/admin/correcciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apply }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo revisar.");
      if (apply) {
        setMessage(`Listo: se guardaron ${data.count} correcciones. Ya se ven en el sitio.`);
        setResult(null);
      } else {
        setResult(data);
      }
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Algo salió mal.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-xl border border-gold/15 bg-noir-surface/40 p-5">
      <h2 className="font-display text-lg text-gold-pale">Corregir erratas y repetidos</h2>
      <p className="mt-1 font-ui text-xs leading-relaxed text-gold-dim">
        Revisa las lecturas, los productos y los planes de membresía y corrige frases con errores (por ejemplo «perpectiva»,
        «Astrologíco»), saca las preguntas frecuentes repetidas y los beneficios que dicen «Próximamente». Primero ves la lista
        de cambios y recién después se guarda. Solo se tocan frases exactas de la lista: lo demás queda igual.
      </p>

      {!result && (
        <button
          type="button"
          onClick={() => run(false)}
          disabled={loading}
          className="focus-ring mt-3 rounded-full border border-gold/40 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10 disabled:opacity-40"
        >
          {loading ? "Revisando…" : "Buscar correcciones"}
        </button>
      )}

      {result && (
        <div className="mt-4">
          {result.count === 0 ? (
            <p className="font-ui text-sm text-gold-pale">
              No encontré nada para corregir: los textos ya están limpios o no coinciden con las frases de la lista.
            </p>
          ) : (
            <>
              <p className="font-ui text-sm text-gold-pale">Se corregirían {result.count} textos:</p>
              <ul className="mt-2 divide-y divide-gold/10 rounded-lg border border-gold/15">
                {result.changes.map((c, i) => (
                  <li key={`${c.id}-${c.field}-${i}`} className="px-4 py-3 font-ui text-sm">
                    <p className="text-gold-pale">
                      <strong>{c.kind}:</strong> {c.name} · <span className="text-gold-dim">{FIELD_LABEL[c.field] ?? c.field}</span>
                    </p>
                    <p className="mt-1 break-words text-xs text-gold-dim">
                      Antes: <span className="text-wine-bright">{c.before}</span>
                    </p>
                    <p className="mt-1 break-words text-xs text-gold-dim">
                      Después: <span className="text-gold">{c.after}</span>
                    </p>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => run(true)}
                  disabled={loading}
                  className="focus-ring rounded-full bg-gold px-5 py-2 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
                >
                  {loading ? "Guardando…" : `Guardar ${result.count} correcciones`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setMessage("");
                  }}
                  disabled={loading}
                  className="focus-ring rounded-full border border-gold/40 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold transition hover:bg-gold/10"
                >
                  Cancelar
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {message && (
        <p role="status" className={`mt-3 font-ui text-sm ${isError ? "text-wine-bright" : "text-gold"}`}>
          {message}
        </p>
      )}
    </section>
  );
}
