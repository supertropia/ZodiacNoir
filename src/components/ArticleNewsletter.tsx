"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";

const DISMISSED_KEY = "zn-nl-dismissed"; // sessionStorage: cerrado en esta visita
const SUBSCRIBED_KEY = "zn-nl-subscribed"; // localStorage: ya se suscribió, no volver a mostrar

function readStorage(kind: "session" | "local", key: string): string | null {
  try {
    return (kind === "session" ? window.sessionStorage : window.localStorage).getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(kind: "session" | "local", key: string, value: string) {
  try {
    (kind === "session" ? window.sessionStorage : window.localStorage).setItem(key, value);
  } catch {
    /* sin almacenamiento disponible: la página funciona igual */
  }
}

type Status = "idle" | "loading" | "success" | "error";

/** Lógica compartida de suscripción para el popup y la tarjeta del final del artículo. */
function useSubscribe(onSuccess?: () => void) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No pude suscribirte. Inténtalo de nuevo.");
      setStatus("success");
      setMessage("¡Listo! Ya eres parte del newsletter. Revisa tu correo: te escribí la bienvenida.");
      setName("");
      setEmail("");
      writeStorage("local", SUBSCRIBED_KEY, "1");
      onSuccess?.();
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Algo salió mal.");
    }
  };

  return { name, setName, email, setEmail, status, message, submit };
}

/** Ventana pequeña y cerrable que invita a suscribirse al leer un artículo. */
export function NewsletterPopup() {
  const [open, setOpen] = useState(false);
  const { name, setName, email, setEmail, status, message, submit } = useSubscribe();

  const close = useCallback(() => {
    setOpen(false);
    writeStorage("session", DISMISSED_KEY, "1");
  }, []);

  // Aparece tras ~8 segundos de lectura o al bajar ~40 % del artículo, lo que ocurra primero.
  useEffect(() => {
    if (readStorage("local", SUBSCRIBED_KEY) || readStorage("session", DISMISSED_KEY)) return;

    let done = false;
    const show = () => {
      if (done) return;
      done = true;
      setOpen(true);
    };
    const timer = window.setTimeout(show, 8000);
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max > 0.4) show();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  // Tras suscribirse, se muestra el mensaje de éxito unos segundos y se cierra sola.
  useEffect(() => {
    if (status !== "success") return;
    const t = window.setTimeout(() => setOpen(false), 5000);
    return () => window.clearTimeout(t);
  }, [status]);

  if (!open) return null;

  // Se dibuja directamente en <body> para que ningún contenedor de la página pueda ensancharla o recortarla.
  return createPortal(
    <div
      role="dialog"
      aria-label="Suscripción al newsletter de Zodiac Noir"
      className="fixed inset-x-3 bottom-3 z-50 box-border max-w-[calc(100vw-1.5rem)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[24rem]"
    >
      <div className="relative box-border max-h-[80vh] w-full min-w-0 overflow-y-auto overflow-x-hidden rounded-3xl border border-gold/40 bg-noir-surface px-5 pb-5 pt-5 shadow-2xl shadow-black/40">
        <button
          type="button"
          onClick={close}
          aria-label="Cerrar"
          className="focus-ring absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-gold-dim transition hover:bg-gold/10 hover:text-gold"
        >
          <span aria-hidden="true" className="text-2xl leading-none">
            ×
          </span>
        </button>

        <p className="pr-10 font-ui text-[11px] uppercase tracking-widest2 text-gold-dim">Gratis · Cada Viernes</p>
        <h2 className="mt-1.5 break-words pr-10 font-display text-lg leading-snug text-gold-pale">
          El Newsletter semanal de Zodiac Noir
        </h2>

        {status === "success" ? (
          <p role="status" aria-live="polite" className="mt-3 break-words font-body text-base leading-relaxed text-gold">
            {message}
          </p>
        ) : (
          <>
            <p className="mt-2 break-words font-body text-sm leading-relaxed text-gold-pale/80">
              Recibe en tu correo los tránsitos y las lunaciones que importan, sin costo. Puedes darte de baja cuando
              quieras.
            </p>
            <form onSubmit={submit} className="mt-3 min-w-0">
              <label htmlFor="popup-newsletter-name" className="sr-only">
                Tu nombre
              </label>
              <input
                id="popup-newsletter-name"
                type="text"
                required
                minLength={2}
                maxLength={60}
                autoComplete="given-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre"
                className="focus-ring mb-2 box-border block w-full min-w-0 rounded-full border border-gold/40 bg-transparent px-4 py-2.5 font-ui text-base text-current placeholder:text-gold-dim focus:border-gold sm:text-sm"
              />
              <label htmlFor="popup-newsletter-email" className="sr-only">
                Correo electrónico
              </label>
              <input
                id="popup-newsletter-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@email.com"
                className="focus-ring box-border block w-full min-w-0 rounded-full border border-gold/40 bg-transparent px-4 py-2.5 font-ui text-base text-current placeholder:text-gold-dim focus:border-gold sm:text-sm"
              />
              <button
                type="submit"
                disabled={status === "loading"}
                className="focus-ring mt-2 box-border block w-full rounded-full bg-gold px-4 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
              >
                {status === "loading" ? "Enviando…" : "Quiero suscribirme"}
              </button>
              <div aria-live="polite">
                {message && (
                  <p className={`mt-2 break-words font-ui text-sm ${status === "error" ? "text-wine-bright" : "text-gold"}`}>
                    {message}
                  </p>
                )}
              </div>
            </form>
            <button
              type="button"
              onClick={close}
              className="focus-ring mt-1 block w-full py-2 text-center font-ui text-sm text-gold-dim transition hover:text-gold"
            >
              Ahora no
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Tarjeta de suscripción al final de cada artículo. */
export function ArticleNewsletterCard() {
  const { name, setName, email, setEmail, status, message, submit } = useSubscribe();

  return (
    <section
      aria-labelledby="article-newsletter-title"
      className="mt-12 rounded-3xl border border-gold/30 bg-noir-surface/60 px-6 py-9 text-center sm:px-10"
    >
      <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Newsletter 100 % gratuito</p>
      <h2 id="article-newsletter-title" className="mt-2 font-display text-2xl text-gold-pale">
        ¿Disfrutaste el contenido?
      </h2>
      <p className="mx-auto mt-3 max-w-md font-body text-lg leading-relaxed text-gold-pale/80">
        Te invito a sumarte al newsletter de Zodiac Noir. Es gratuito y te envío tips, recomendaciones y mucho más
        directo a tu correo. Puedes darte de baja cuando quieras.
      </p>

      {status === "success" ? (
        <p role="status" aria-live="polite" className="mt-5 font-body text-lg text-gold">
          {message}
        </p>
      ) : (
        <form onSubmit={submit} className="mx-auto mt-6 max-w-md">
          <label htmlFor="article-newsletter-name" className="sr-only">
            Tu nombre
          </label>
          <input
            id="article-newsletter-name"
            type="text"
            required
            minLength={2}
            maxLength={60}
            autoComplete="given-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tu nombre"
            className="focus-ring mb-3 w-full rounded-full border border-gold/40 bg-transparent px-5 py-3 font-ui text-sm text-current placeholder:text-gold-dim focus:border-gold"
          />
          <div className="flex flex-col gap-3 sm:flex-row">
            <label htmlFor="article-newsletter-email" className="sr-only">
              Correo electrónico
            </label>
            <input
              id="article-newsletter-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@email.com"
              className="focus-ring flex-1 rounded-full border border-gold/40 bg-transparent px-5 py-3 font-ui text-sm text-current placeholder:text-gold-dim focus:border-gold"
            />
            <button
              type="submit"
              disabled={status === "loading"}
              className="focus-ring shrink-0 rounded-full bg-gold px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
            >
              {status === "loading" ? "Enviando…" : "Sumarme gratis"}
            </button>
          </div>
          <div aria-live="polite">
            {message && (
              <p className={`mt-3 font-ui text-sm ${status === "error" ? "text-wine-bright" : "text-gold"}`}>
                {message}
              </p>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
