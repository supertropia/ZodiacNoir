"use client";

import { useState, type FormEvent } from "react";
import { TurnstileWidget, turnstileOn } from "@/components/TurnstileWidget";
import { getAttribution } from "@/components/SiteTracker";
import { trackCta } from "@/components/BuyClickTracker";

/**
 * Muestra gratis de un producto: formulario a la vista en la ficha (mismo estilo que el adelanto de la Guía).
 * La persona escribe su nombre y su correo, pasa la verificación «no soy un robot» y la muestra le llega por correo
 * (con el enlace al producto). También queda sumada al newsletter.
 * `slug` es el producto (o diseño) del que se pide la muestra.
 */
export function SampleRequestForm({ slug, title }: { slug: string; title: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // campo trampa para robots
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === "sending") return;
    if (turnstileOn && !turnstileToken) {
      setError("Un momento: estamos comprobando que eres una persona. Inténtalo de nuevo en unos segundos.");
      return;
    }
    setState("sending");
    setError("");
    trackCta("muestra-enviar");
    try {
      const attribution = getAttribution();
      const res = await fetch("/api/muestra/solicitar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          slug,
          website,
          turnstileToken,
          utm: attribution?.utm ?? "",
          ref: attribution?.ref ?? "",
          campaign: attribution?.campaign ?? "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No pudimos enviar la muestra. Inténtalo de nuevo.");
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos enviar la muestra. Inténtalo de nuevo.");
      setState("idle");
      setTurnstileToken("");
      setTurnstileReset((n) => n + 1);
    }
  };

  const inputClass =
    "focus-ring w-full min-w-0 rounded-full border border-transparent bg-white px-5 py-3 font-ui text-[15px] text-[#1B2A4A] placeholder:text-[#8A8F9E]";

  if (state === "done") {
    return (
      <div
        role="status"
        className="mt-4 rounded-3xl border border-[#E5A93C]/60 bg-[#1B2A4A] px-5 py-6 text-white shadow-[0_14px_34px_-18px_rgba(27,42,74,0.6)] sm:px-6"
      >
        <p className="font-display text-xl text-white">Listo{name.trim() ? `, ${name.trim()}` : ""}</p>
        <p className="mt-1 font-ui text-sm leading-relaxed text-[#D3D8E6]">
          Revisa tu bandeja de entrada, te he enviado la muestra gratuita a{" "}
          <span className="break-all font-bold text-[#F3DDB0]">{email}</span>. Si no la ves en unos minutos, mira también la carpeta de
          promociones o de spam.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-label={`Muestra gratis de ${title}`}
      className="mt-4 rounded-3xl border border-[#E5A93C]/50 bg-[#1B2A4A] px-5 py-6 text-white shadow-[0_14px_34px_-18px_rgba(27,42,74,0.6)] sm:px-6"
    >
      <p className="font-ui text-[11px] font-bold uppercase tracking-[0.14em] text-[#F3DDB0]">Muestra gratis</p>
      <p className="mt-1 font-display text-xl leading-snug text-white">Mira cómo es por dentro</p>
      <p className="mt-1 font-ui text-sm leading-relaxed text-[#D3D8E6]">
        Escribe tu nombre y tu correo y te enviamos una muestra de «{title}» de forma gratuita.
      </p>
      <div className="mt-4 flex flex-col gap-3">
        <label htmlFor={`muestra-nombre-${slug}`} className="sr-only">
          Tu nombre
        </label>
        <input
          id={`muestra-nombre-${slug}`}
          type="text"
          autoComplete="given-name"
          required
          minLength={2}
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Tu nombre"
          className={inputClass}
        />
        <label htmlFor={`muestra-email-${slug}`} className="sr-only">
          Tu correo
        </label>
        <input
          id={`muestra-email-${slug}`}
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="tu@correo.com"
          className={inputClass}
        />
        {/* Campo trampa: las personas no lo ven; los robots sí lo completan. */}
        <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
          <label>
            Sitio web
            <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </label>
        </div>
        <button
          type="submit"
          disabled={state === "sending"}
          className="focus-ring min-h-[48px] rounded-full bg-[#D9694A] px-6 py-3 font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#101A33] transition hover:bg-[#E8805F] disabled:opacity-60"
        >
          {state === "sending" ? "Enviando…" : "Enviarme la muestra gratis"}
        </button>
      </div>
      <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileReset} />
      <p className="mt-3 font-ui text-xs leading-relaxed text-[#D3D8E6]">
        Al pedirla también te sumamos al newsletter de los viernes. Puedes darte de baja cuando quieras desde el enlace que aparece al
        final de cada correo.
      </p>
      {error && (
        <p role="alert" className="mt-2 font-ui text-sm text-[#FFB4A2]">
          {error}
        </p>
      )}
    </form>
  );
}
