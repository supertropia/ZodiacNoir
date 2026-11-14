"use client";

import { useState, type FormEvent } from "react";

// Formulario de suscripción al newsletter para la portada (calendario y bloque "Súmate").
// Usa la misma lista de suscriptores que el resto del sitio: hay una sola.
export function HomeSubscribeForm({
  id,
  button = "Suscribirme",
  placeholder = "tu correo electrónico",
}: {
  id: string;
  button?: string;
  placeholder?: string;
}) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setState("loading");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No pudimos suscribirte.");
      setState("success");
      setMessage("Listo: ya estás en el newsletter. Revisa tu correo.");
      setEmail("");
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
    }
  };

  return (
    <form onSubmit={onSubmit} className="w-full">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor={id} className="sr-only">
          Correo electrónico
        </label>
        <input
          id={id}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={placeholder}
          className="focus-ring min-w-0 flex-1 rounded-full border border-gold/40 bg-noir-surface px-5 py-3 font-ui text-sm text-gold-pale placeholder:text-gold-dim focus:border-gold"
        />
        <button
          type="submit"
          disabled={state === "loading"}
          className="focus-ring shrink-0 rounded-full bg-gold px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
        >
          {state === "loading" ? "Enviando…" : button}
        </button>
      </div>
      {message && (
        <p
          role="status"
          className={`mt-3 font-ui text-sm ${state === "error" ? "text-wine-bright" : "text-gold"}`}
        >
          {message}
        </p>
      )}
    </form>
  );
}
