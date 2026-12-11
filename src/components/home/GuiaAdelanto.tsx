"use client";

import { useState, type FormEvent } from "react";
import { trackCta } from "@/components/BuyClickTracker";
import { getAttribution } from "@/components/SiteTracker";
import { TurnstileWidget, turnstileOn } from "@/components/TurnstileWidget";

// «Quiero ver un adelanto gratis»: la persona deja su nombre, elige su signo y escribe su correo.
// Recibe por correo las primeras páginas de su signo de la Guía Astrológica 2027 y queda sumada al newsletter.
// Se muestra dentro del bloque azul de la Guía en la portada. Si todavía no hay adelantos cargados
// (Admin › Adelantos de la guía), no muestra nada.
export function GuiaAdelanto({ slug, signs }: { slug: string; signs: { slug: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [sign, setSign] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // campo trampa para robots
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  if (!signs || signs.length === 0) return null;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === "sending") return;
    if (turnstileOn && !turnstileToken) {
      setError("Un momento: estamos comprobando que eres una persona. Inténtalo de nuevo en unos segundos.");
      return;
    }
    setState("sending");
    setError("");
    trackCta("guia-adelanto-enviar");
    try {
      const res = await fetch("/api/muestra/solicitar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          slug,
          sign,
          website,
          turnstileToken,
          utm: getAttribution()?.utm ?? "",
          ref: getAttribution()?.ref ?? "",
          campaign: getAttribution()?.campaign ?? "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No pudimos enviar el adelanto. Inténtalo de nuevo.");
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos enviar el adelanto. Inténtalo de nuevo.");
      setState("idle");
      setTurnstileToken("");
      setTurnstileReset((n) => n + 1);
    }
  };

  if (state === "done") {
    return (
      <div role="status" className="mt-2 max-w-[520px] rounded-2xl border border-[#E5A93C]/60 bg-white/10 px-5 py-4">
        <p className="font-display text-xl text-white">Listo{name.trim() ? `, ${name.trim()}` : ""}</p>
        <p className="mt-1 font-ui text-sm leading-relaxed text-[#D3D8E6]">
          Revisa tu bandeja de entrada, te he enviado el adelanto gratuito a{" "}
          <span className="break-all font-bold text-[#F3DDB0]">{email}</span>. Si no lo ves en unos minutos, mira también la carpeta de
          promociones o de spam.
        </p>
      </div>
    );
  }

  const inputClass =
    "focus-ring min-w-0 rounded-full border border-transparent bg-white px-5 py-3 font-ui text-[15px] text-[#1B2A4A] placeholder:text-[#8A8F9E]";

  if (!open) {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={() => {
            trackCta("guia-adelanto-abrir");
            setOpen(true);
          }}
          className="focus-ring rounded-full border border-[#F3DDB0] px-[26px] py-[13px] font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#F3DDB0] transition hover:bg-white/10"
        >
          Quiero ver un adelanto gratis
        </button>
        <span className="font-ui text-[13px] text-[#D3D8E6]">Las primeras páginas de tu signo, por correo.</span>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-2 w-full max-w-[520px] rounded-2xl border border-[#E5A93C]/50 bg-white/10 p-5">
      <p className="font-display text-xl text-white">Te enviamos un adelanto de tu signo</p>
      <p className="mt-1 font-ui text-sm text-[#D3D8E6]">
        Escribe tu nombre, elige tu signo y deja tu correo. Recibirás las primeras páginas de la Guía Astrológica 2027 para tu signo.
      </p>
      <div className="mt-4 flex flex-col gap-3">
        <label htmlFor="guia-adelanto-nombre" className="sr-only">
          Tu nombre
        </label>
        <input
          id="guia-adelanto-nombre"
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
        <label htmlFor="guia-adelanto-signo" className="sr-only">
          Tu signo
        </label>
        <select
          id="guia-adelanto-signo"
          required
          value={sign}
          onChange={(e) => setSign(e.target.value)}
          className={inputClass}
        >
          <option value="">Tu signo</option>
          {signs.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.name}
            </option>
          ))}
        </select>
        <label htmlFor="guia-adelanto-correo" className="sr-only">
          Tu correo
        </label>
        <input
          id="guia-adelanto-correo"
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
          className="focus-ring rounded-full bg-[#D9694A] px-6 py-3.5 font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#101A33] transition hover:bg-[#E8805F] disabled:opacity-60"
        >
          {state === "sending" ? "Enviando…" : "Enviarme mi adelanto"}
        </button>
      </div>
      <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileReset} />
      <p className="mt-3 font-ui text-xs leading-relaxed text-[#D3D8E6]">
        Al pedirlo también te sumamos al newsletter de los viernes. Puedes darte de baja cuando quieras desde el enlace que aparece al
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
