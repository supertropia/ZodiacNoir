"use client";

import { useState, type FormEvent } from "react";
import { getAttribution } from "@/components/SiteTracker";
import { TurnstileWidget, turnstileOn } from "@/components/TurnstileWidget";

/**
 * Formulario de la página de un regalo: pide nombre y correo, envía el PDF por correo y suma a la persona al newsletter.
 * Con el enlace de seguimiento (utm_source / utm_campaign) manda también de qué red y campaña llegó la persona.
 */
export function GiftSignupForm({ slug, buttonText }: { slug: string; buttonText: string }) {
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

    // Primero lo que dice el enlace; si la persona recargó o navegó, lo que recordó el sitio en esta pestaña.
    let utmSource = "";
    let utmCampaign = "";
    try {
      const params = new URLSearchParams(window.location.search);
      utmSource = params.get("utm_source") ?? "";
      utmCampaign = params.get("utm_campaign") ?? "";
    } catch {
      // sin acceso a la dirección
    }
    if (!utmSource) {
      const attr = getAttribution();
      if (attr) {
        utmSource = attr.utm || "";
        if (!utmCampaign) utmCampaign = attr.campaign || "";
      }
    }

    try {
      const res = await fetch("/api/regalo/solicitar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, slug, website, utmSource, utmCampaign, turnstileToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No pudimos enviar el regalo. Inténtalo de nuevo.");
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos enviar el regalo. Inténtalo de nuevo.");
      setState("idle");
      setTurnstileToken("");
      setTurnstileReset((n) => n + 1);
    }
  };

  if (state === "done") {
    return (
      <div role="status" className="rounded-2xl border border-gold/40 bg-gold/10 px-6 py-6 text-center">
        <p className="font-display text-2xl text-gold-pale">Listo{name.trim() ? `, ${name.trim()}` : ""}, te lo enviamos</p>
        <p className="mt-2 font-body text-lg leading-relaxed text-gold-pale/90">
          Revisa tu correo (<span className="break-all text-gold">{email}</span>). Si no lo ves en unos minutos, mira también la carpeta de
          promociones o de spam.
        </p>
      </div>
    );
  }

  const inputClass =
    "focus-ring w-full rounded-full border border-gold/40 bg-noir-bg px-5 py-3 font-ui text-base text-gold-pale placeholder:text-gold-dim";

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      <div>
        <label className="sr-only" htmlFor="regalo-nombre">Tu nombre</label>
        <input
          id="regalo-nombre"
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
      </div>
      <div>
        <label className="sr-only" htmlFor="regalo-email">Tu correo</label>
        <input
          id="regalo-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="tu@correo.com"
          className={inputClass}
        />
      </div>
      {/* Campo trampa: las personas no lo ven; los robots sí lo completan. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
        <label>
          Sitio web
          <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>
      <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileReset} />
      <button
        type="submit"
        disabled={state === "sending"}
        className="focus-ring w-full rounded-full bg-gold px-6 py-3.5 font-ui text-base font-bold uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
      >
        {state === "sending" ? "Enviando…" : buttonText}
      </button>
      <p className="font-ui text-xs leading-relaxed text-gold-dim">
        Al pedirlo también te sumamos al boletín semanal de Zodiac Noir. Puedes darte de baja cuando quieras desde el enlace que aparece al
        final de cada correo.
      </p>
      {error && (
        <p role="alert" className="font-ui text-sm text-wine-bright">
          {error}
        </p>
      )}
    </form>
  );
}
