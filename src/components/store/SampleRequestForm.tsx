"use client";

import { useState, type FormEvent } from "react";
import { TurnstileWidget, turnstileOn } from "@/components/TurnstileWidget";
import { BTN_SAMPLE } from "@/lib/ui-buttons";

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
      setError("Un momento: estoy comprobando que eres una persona. Inténtalo de nuevo en unos segundos.");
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
      if (!res.ok) throw new Error(data.error || "No pude enviar la muestra. Inténtalo de nuevo.");
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pude enviar la muestra. Inténtalo de nuevo.");
      setState("idle");
      setTurnstileToken("");
      setTurnstileReset((n) => n + 1);
    }
  };

  if (state === "done") {
    return (
      <div role="status" className="mt-4 rounded-2xl border-2 border-[#E5A93C]/70 bg-[#FBF1DB] px-5 py-4 text-[#1B2A4A]">
        <p className="font-display text-xl">Listo{name.trim() ? `, ${name.trim()}` : ""}, te envié la muestra</p>
        <p className="mt-1 font-ui text-sm leading-relaxed">
          Revisa tu correo (<span className="break-all font-bold">{email}</span>). Si no la ves en unos minutos, mira también la carpeta
          de promociones o de spam.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4">
      {!open ? (
        <div>
          <button type="button" onClick={() => setOpen(true)} data-cta="muestra-abrir" className={BTN_SAMPLE}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0" aria-hidden="true">
              <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 20h14" />
            </svg>
            Descargar muestra gratis
          </button>
          <p className="mt-2 text-center font-ui text-xs leading-snug text-gold-pale/80">
            Mira cómo es por dentro antes de decidir: te llega por correo, sin costo.
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="rounded-2xl border-2 border-[#E5A93C]/70 bg-[#FBF1DB] px-5 py-5 text-[#1B2A4A]">
          <p className="font-display text-xl">Te envío una muestra de «{title}»</p>
          <p className="mt-1 font-ui text-sm">Escribe tu nombre y tu correo y recibirás el PDF de muestra en unos minutos.</p>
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
              className="focus-ring min-w-[10rem] flex-1 rounded-full border-2 border-[#1B2A4A]/40 bg-white px-4 py-3 font-ui text-sm text-[#1B2A4A] placeholder:text-[#1B2A4A]/60"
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
              className="focus-ring min-w-[14rem] flex-1 rounded-full border-2 border-[#1B2A4A]/40 bg-white px-4 py-3 font-ui text-sm text-[#1B2A4A] placeholder:text-[#1B2A4A]/60"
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
              {state === "sending" ? "Enviando…" : "Enviarme la muestra"}
            </button>
          </div>
          <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileReset} />
          <p className="mt-3 font-ui text-xs leading-relaxed text-[#1B2A4A]/85">
            Al pedir la muestra también te sumo al newsletter de Zodiac Noir. Puedes darte de baja cuando quieras desde el enlace
            que aparece al final de cada correo.
          </p>
          {error && (
            <p role="alert" className="mt-2 font-ui text-sm font-semibold text-[#8A1F1F]">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
