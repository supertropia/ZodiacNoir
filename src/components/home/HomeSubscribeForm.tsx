"use client";

import { useState, type FormEvent } from "react";

// Formulario de suscripción al newsletter para la portada (calendario y bloque "Súmate").
// Usa la misma lista de suscriptores que el resto del sitio: hay una sola.
// variant "dark": para tarjetas azul oscuro (campo blanco y botón terracota).
// variant "light": para tarjetas claras (campo blanco y botón azul tinta).
export function HomeSubscribeForm({
  id,
  button = "Suscribirme",
  placeholder = "tu correo electrónico",
  variant = "light",
}: {
  id: string;
  button?: string;
  placeholder?: string;
  variant?: "dark" | "light";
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

  const dark = variant === "dark";
  const inputClass = dark
    ? "border border-transparent bg-white text-[#1B2A4A] placeholder:text-[#8A8F9E]"
    : "border border-[#E6D9C3] bg-white text-[#1B2A4A] placeholder:text-[#8A8F9E]";
  const buttonClass = dark
    ? "bg-[#D9694A] text-[#101A33] hover:bg-[#E8805F]"
    : "bg-[#1B2A4A] text-[#F6EFE4] hover:bg-[#26396A]";
  const okClass = dark ? "text-[#F3DDB0]" : "text-gold";
  const errClass = dark ? "text-[#FFB4A2]" : "text-wine-bright";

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
          className={`focus-ring min-w-0 flex-1 rounded-full px-5 py-3.5 font-ui text-[15px] ${inputClass}`}
        />
        <button
          type="submit"
          disabled={state === "loading"}
          className={`focus-ring shrink-0 rounded-full px-6 py-3.5 font-ui text-sm font-bold uppercase tracking-[0.08em] transition disabled:opacity-60 ${buttonClass}`}
        >
          {state === "loading" ? "Enviando…" : button}
        </button>
      </div>
      {message && (
        <p role="status" className={`mt-3 font-ui text-sm ${state === "error" ? errClass : okClass}`}>
          {message}
        </p>
      )}
    </form>
  );
}
