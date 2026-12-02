"use client";

import { useState } from "react";

export function ReminderOptOutForm({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");

  const onConfirm = async () => {
    setState("loading");
    try {
      const res = await fetch("/api/carrito/recordatorio-baja", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) throw new Error("No se pudo procesar");
      setState("done");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <div role="status">
        <p className="font-display text-2xl">Listo, no te escribiremos más por el carrito.</p>
        <p className="mt-3 font-body text-lg opacity-80">Tus compras, tu cuenta y el boletín no se modifican.</p>
      </div>
    );
  }

  return (
    <div>
      <p className="font-body text-lg opacity-80">
        Si confirmas, dejarás de recibir recordatorios sobre los productos que dejaste en tu carrito. Esto no cambia tu suscripción al boletín.
      </p>
      <button
        onClick={onConfirm}
        disabled={state === "loading"}
        className="focus-ring mt-6 rounded-full bg-gold px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
      >
        {state === "loading" ? "Procesando…" : "Confirmar"}
      </button>
      {state === "error" && (
        <p role="alert" className="mt-4 font-ui text-sm text-wine-bright">
          No pudimos procesarlo. Inténtalo de nuevo o escríbenos a zodiacnoir@zodiacnoirweb.com.
        </p>
      )}
    </div>
  );
}
