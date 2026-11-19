"use client";

import { useState } from "react";

// Botón del panel: copia la ficha del pedido (datos de nacimiento, consulta y temas, siempre en el mismo
// orden) para pegarla en el proyecto donde se redacta la lectura. Muestra la ficha en un desplegable por si quieres revisarla.
export function ReadingSheetCopy({ sheet }: { sheet: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  const onCopy = async () => {
    setFailed(false);
    try {
      await navigator.clipboard.writeText(sheet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Si el navegador no deja copiar solo, se puede copiar a mano desde el desplegable.
      setFailed(true);
    }
  };

  return (
    <div className="mt-5 rounded-xl border border-gold/15 bg-noir-bg/40 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onCopy}
          className="focus-ring shrink-0 rounded-full border border-gold/50 px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-gold transition hover:bg-gold/10"
        >
          {copied ? "Ficha copiada" : "Copiar ficha"}
        </button>
        <p className="font-ui text-xs text-gold-dim">Para pegar en el proyecto donde redactas la lectura.</p>
      </div>
      {failed && (
        <p role="alert" className="mt-2 font-ui text-xs text-wine-bright">
          Tu navegador no permitió copiar solo. Abre «Ver ficha», selecciona el texto y cópialo.
        </p>
      )}
      <details className="mt-3">
        <summary className="cursor-pointer font-ui text-xs text-gold underline">Ver ficha</summary>
        <pre className="mt-2 whitespace-pre-wrap font-ui text-xs leading-relaxed text-gold-pale/90">{sheet}</pre>
      </details>
    </div>
  );
}
