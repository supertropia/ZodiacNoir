"use client";

import { useState, type FormEvent } from "react";
import { TurnstileWidget, turnstileOn } from "@/components/TurnstileWidget";

/**
 * «Quiero ver una muestra gratis»: pide el correo, envía el PDF de muestra y suma a la persona al newsletter.
 * `slug` es el producto (o diseño) del que se pide la muestra.
 */
export function SampleRequestForm({ slug, title }: { slug: string; title: string }) {
  const [open, setOpen] = useState(false);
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
    try {
      const res = await fetch("/api/muestra/solicitar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, slug, website, turnstileToken }),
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

  if (state === "done") {
    return (
      <div role="status" className="mt-5 rounded-xl border border-gold/40 bg-gold/10 px-5 py-4">
        <p className="font-display text-lg text-gold-pale">Listo{name.trim() ? `, ${name.trim()}` : ""}, te enviamos la muestra</p>
        <p className="mt-1 font-ui text-sm leading-relaxed text-gold-pale/90">
          Revisa tu correo (<span className="break-all text-gold">{email}</span>). Si no la ves en unos minutos, mira también la carpeta
          de promociones o de spam.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-5 rounded-xl border border-gold/30 bg-gold/5 px-5 py-4">
      {!open ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-ui text-sm text-gold-pale">¿Quieres ver cómo es por dentro antes de decidir?</p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="focus-ring rounded-full border border-gold/60 px-5 py-2 font-ui text-sm font-medium uppercase tracking-wide text-gold-pale transition hover:bg-gold/10"
          >
            Quiero ver una muestra gratis
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate>
          <p className="font-display text-lg text-gold-pale">Te enviamos una muestra de «{title}»</p>
          <p className="mt-1 font-ui text-sm text-gold-pale/85">Escribe tu nombre y tu correo y recibirás el PDF de muestra en unos minutos.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className="sr-only" htmlFor={`muestra-nombre-${slug}`}>Tu nombre</label>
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
              className="focus-ring min-w-[10rem] flex-1 rounded-full border border-gold/40 bg-noir-bg px-4 py-2.5 font-ui text-sm text-gold-pale placeholder:text-gold-dim"
            />
            <label className="sr-only" htmlFor={`muestra-email-${slug}`}>Tu correo</label>
            <input
              id={`muestra-email-${slug}`}
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="focus-ring min-w-[14rem] flex-1 rounded-full border border-gold/40 bg-noir-bg px-4 py-2.5 font-ui text-sm text-gold-pale placeholder:text-gold-dim"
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
              className="focus-ring rounded-full bg-gold px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
            >
              {state === "sending" ? "Enviando…" : "Enviarme la muestra"}
            </button>
          </div>
          <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileReset} />
          <p className="mt-2 font-ui text-xs leading-relaxed text-gold-dim">
            Al pedir la muestra también te sumamos al boletín semanal de Zodiac Noir. Puedes darte de baja cuando quieras desde el enlace
            que aparece al final de cada correo.
          </p>
          {error && (
            <p role="alert" className="mt-2 font-ui text-sm text-wine-bright">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
