"use client";

import { useState, type FormEvent } from "react";
import { getAttribution } from "@/components/SiteTracker";
import { trackCta } from "@/components/BuyClickTracker";
import { TurnstileWidget, turnstileOn } from "@/components/TurnstileWidget";

// Formulario de suscripción al newsletter para la portada (calendario y bloque "Súmate") y los artículos.
// Usa la misma lista de suscriptores que el resto del sitio: hay una sola.
// variant "dark": para tarjetas azul oscuro (campo blanco y botón terracota).
// variant "light": para tarjetas claras (campo blanco y botón azul tinta).
// signs: si se pasa una lista, se muestra un selector «Tu signo» y se envía el adelanto de ese signo (regalo de bienvenida).
export function HomeSubscribeForm({
  id,
  button = "Suscribirme",
  placeholder = "tu correo electrónico",
  variant = "light",
  signs,
}: {
  id: string;
  button?: string;
  placeholder?: string;
  variant?: "dark" | "light";
  signs?: { slug: string; name: string }[];
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sign, setSign] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // campo trampa para robots (solo en el regalo del adelanto)
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);

  const withSign = Boolean(signs && signs.length > 0);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === "loading") return;
    if (withSign && turnstileOn && !turnstileToken) {
      setState("error");
      setMessage("Un momento: estamos comprobando que eres una persona. Inténtalo de nuevo en unos segundos.");
      return;
    }
    setState("loading");
    trackCta("newsletter-enviar");
    try {
      const attr = getAttribution();
      // Con el regalo del adelanto se usa el mismo envío que la ficha de la Guía: con verificación, con el pedido
      // registrado en el panel (Seguimiento de interés) y con aviso honesto si el correo no pudo salir.
      const res = withSign
        ? await fetch("/api/muestra/solicitar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name,
              email,
              slug: "",
              sign,
              website,
              turnstileToken,
              utm: attr?.utm ?? "",
              ref: attr?.ref ?? "",
              campaign: attr?.campaign ?? "",
            }),
          })
        : await fetch("/api/newsletter/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name,
              email,
              utm: attr?.utm ?? "",
              ref: attr?.ref ?? "",
            }),
          });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No pude suscribirte.");
      setState("success");
      setMessage(
        withSign
          ? "Revisa tu bandeja de entrada, te he enviado el adelanto gratuito."
          : "Listo: ya estás en el newsletter. Revisa tu correo."
      );
      setName("");
      setEmail("");
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
      if (withSign) {
        setTurnstileToken("");
        setTurnstileReset((n) => n + 1);
      }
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
      <label htmlFor={`${id}-nombre`} className="sr-only">
        Tu nombre
      </label>
      <input
        id={`${id}-nombre`}
        type="text"
        required
        minLength={2}
        maxLength={60}
        autoComplete="given-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="tu nombre"
        className={`focus-ring mb-3 w-full min-w-0 rounded-full px-5 py-3.5 font-ui text-[15px] ${inputClass}`}
      />
      <div className={`flex flex-col gap-3 ${withSign ? "" : "sm:flex-row"}`}>
        {withSign && (
          <>
            <label htmlFor={`${id}-signo`} className="sr-only">
              Tu signo
            </label>
            <select
              id={`${id}-signo`}
              required
              value={sign}
              onChange={(e) => setSign(e.target.value)}
              className={`focus-ring w-full min-w-0 rounded-full px-5 py-3.5 font-ui text-[15px] ${inputClass}`}
            >
              <option value="">Tu signo</option>
              {signs!.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </select>
          </>
        )}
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
          className={`focus-ring w-full min-w-0 flex-1 rounded-full px-5 py-3.5 font-ui text-[15px] ${inputClass}`}
        />
        <button
          type="submit"
          disabled={state === "loading"}
          className={`focus-ring shrink-0 rounded-full px-6 py-3.5 font-ui text-sm font-bold uppercase tracking-[0.08em] transition disabled:opacity-60 ${withSign ? "w-full" : ""} ${buttonClass}`}
        >
          {state === "loading" ? "Enviando…" : button}
        </button>
      </div>
      {withSign && (
        <>
          {/* Campo trampa: las personas no lo ven; los robots sí lo completan. */}
          <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
            <label>
              Sitio web
              <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </label>
          </div>
          <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileReset} />
        </>
      )}
      {message && (
        <p role="status" className={`mt-3 font-ui text-sm ${state === "error" ? errClass : okClass}`}>
          {message}
        </p>
      )}
    </form>
  );
}
