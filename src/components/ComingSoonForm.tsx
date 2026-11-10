"use client";

import { useState } from "react";
import type { PageKey } from "@/lib/page-visibility-shared";

// Formulario de la pantalla "Próximamente": correo + mensaje opcional para reservas y consultas.
export function ComingSoonForm({ pageKey, messageLabel, messagePlaceholder }: { pageKey: PageKey; messageLabel: string; messagePlaceholder: string }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // campo trampa para robots: las personas no lo ven
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/pages/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageKey, email, message, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No pudimos guardar tu correo.");
      setStatus("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
      setStatus("idle");
    }
  };

  if (status === "done") {
    return (
      <div role="status" className="rounded-2xl border border-gold/40 bg-gold/5 p-6 text-center">
        <p className="font-display text-xl text-gold-pale">¡Listo, recibimos tu correo! ✦</p>
        <p className="mt-2 font-body text-lg text-gold-pale/85">Te escribiremos apenas tengamos novedades.</p>
      </div>
    );
  }

  const inputClass =
    "focus-ring w-full rounded-xl border border-gold/30 bg-noir-bg/60 px-4 py-3 font-body text-lg text-gold-pale placeholder:text-gold-dim/70";

  return (
    <form onSubmit={onSubmit} className="space-y-4 text-left" noValidate>
      <div>
        <label htmlFor="cs-email" className="mb-1 block font-ui text-xs uppercase tracking-wide text-gold-dim">
          Tu correo
        </label>
        <input
          id="cs-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="tu@correo.com"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="cs-message" className="mb-1 block font-ui text-xs uppercase tracking-wide text-gold-dim">
          {messageLabel} <span className="normal-case text-gold-dim/80">(opcional)</span>
        </label>
        <textarea
          id="cs-message"
          rows={3}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={messagePlaceholder}
          className={inputClass}
        />
      </div>
      {/* Campo trampa: oculto para las personas, los robots suelen completarlo. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="cs-website">No completar</label>
        <input id="cs-website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      {error && (
        <p role="alert" className="font-ui text-sm text-wine-bright">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={status === "sending"}
        className="focus-ring w-full rounded-full bg-gold px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
      >
        {status === "sending" ? "Enviando…" : "Avísame cuando abra"}
      </button>
    </form>
  );
}
