"use client";

import { useState } from "react";

// Muestra un código de descuento con un botón para copiarlo.
export function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Si el navegador no deja copiar, el código sigue a la vista para escribirlo a mano.
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center justify-center gap-3">
      <span className="rounded-xl border-2 border-dashed border-gold bg-noir-bg/40 px-5 py-2.5 font-display text-2xl tracking-[0.25em] text-gold-bright">
        {code}
      </span>
      <button
        type="button"
        onClick={copy}
        className="focus-ring rounded-full border border-gold/50 px-5 py-2.5 font-ui text-xs uppercase tracking-wide text-gold hover:bg-gold/10"
      >
        {copied ? "¡Copiado!" : "Copiar código"}
      </button>
    </div>
  );
}
