"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { TurnstileWidget, turnstileOn } from "@/components/TurnstileWidget";
import { BTN_PEEK } from "@/lib/ui-buttons";
import { getAttribution } from "@/components/SiteTracker";

/**
 * Muestra gratis de un producto: botón «Ver cómo es por dentro».
 * Al tocarlo se abre una ventana con las páginas de muestra difuminadas de fondo y un solo paso: escribir nombre y correo.
 * Al enviarlo, la muestra llega por correo (con el enlace al producto) y la persona queda en el newsletter.
 * `slug` es el producto (o diseño) del que se pide la muestra.
 */

const PDFJS_VERSION = "4.4.168";
const PDFJS_ROOT = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}`;
const PDFJS_BASE = `${PDFJS_ROOT}/build`;
const PREVIEW_PAGES = 3;
const PREVIEW_WIDTH = 640;

type PdfViewport = { width: number; height: number };
type PdfPage = {
  getViewport: (options: { scale: number }) => PdfViewport;
  render: (options: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewport }) => { promise: Promise<void> };
};
type PdfDocument = { numPages: number; getPage: (n: number) => Promise<PdfPage>; destroy: () => Promise<void> };
type PdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (source: { url: string; standardFontDataUrl: string; cMapUrl: string; cMapPacked: boolean }) => {
    promise: Promise<PdfDocument>;
    destroy: () => Promise<void>;
  };
};

let pdfJsPromise: Promise<PdfJs> | null = null;
function loadPdfJs(): Promise<PdfJs> {
  if (!pdfJsPromise) {
    const url = `${PDFJS_BASE}/pdf.min.mjs`;
    pdfJsPromise = import(/* webpackIgnore: true */ url).then((mod) => {
      const lib = mod as PdfJs;
      lib.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}/pdf.worker.min.mjs`;
      return lib;
    });
    pdfJsPromise.catch(() => {
      pdfJsPromise = null;
    });
  }
  return pdfJsPromise;
}

/** Las primeras páginas de la muestra dibujadas muy difuminadas: se adivina que hay contenido, pero no se puede leer. */
function BlurredPages({ url }: { url: string }) {
  const holderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let doc: PdfDocument | null = null;
    (async () => {
      try {
        const lib = await loadPdfJs();
        const task = lib.getDocument({
          url,
          standardFontDataUrl: `${PDFJS_ROOT}/standard_fonts/`,
          cMapUrl: `${PDFJS_ROOT}/cmaps/`,
          cMapPacked: true,
        });
        doc = await task.promise;
        const count = Math.min(PREVIEW_PAGES, doc.numPages);
        for (let n = 1; n <= count; n += 1) {
          const page = await doc.getPage(n);
          if (cancelled || !holderRef.current) return;
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: PREVIEW_WIDTH / base.width });
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(viewport.width);
          canvas.height = Math.round(viewport.height);
          canvas.style.width = "100%";
          canvas.style.height = "auto";
          canvas.style.background = "#fff";
          canvas.style.borderRadius = "6px";
          const context = canvas.getContext("2d");
          if (!context) continue;
          await page.render({ canvasContext: context, viewport }).promise;
          if (cancelled || !holderRef.current) return;
          holderRef.current.appendChild(canvas);
        }
      } catch (error) {
        // Si no se puede dibujar, queda el fondo liso: el paso del correo funciona igual.
        console.error("No se pudo dibujar la vista previa difuminada:", error);
      }
    })();
    return () => {
      cancelled = true;
      doc?.destroy().catch(() => {});
    };
  }, [url]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 select-none overflow-hidden"
      style={{ filter: "blur(9px)", transform: "scale(1.06)" }}
    >
      <div ref={holderRef} className="mx-auto flex max-w-[640px] flex-col gap-3 px-4 py-6" />
    </div>
  );
}

function SampleGate({ slug, title, onClose }: { slug: string; title: string; onClose: () => void }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // campo trampa para robots
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  // Cierre con Escape, sin desplazamiento de la página de fondo.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // Dirección de la muestra, solo para dibujar el fondo difuminado.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/muestra/ver?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || typeof data.url !== "string") {
          setUnavailable(typeof data.error === "string" ? data.error : "La muestra de este producto todavía no está disponible.");
          return;
        }
        setPreviewUrl(data.url);
      } catch {
        // Sin fondo difuminado, el formulario sigue funcionando.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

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
        body: JSON.stringify({
          name,
          email,
          slug,
          website,
          turnstileToken,
          utm: getAttribution()?.utm ?? "",
          ref: getAttribution()?.ref ?? "",
          campaign: getAttribution()?.campaign ?? "",
        }),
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

  const inputClass =
    "focus-ring w-full rounded-full border-2 border-[#1B2A4A]/40 bg-white px-4 py-3 font-ui text-sm text-[#1B2A4A] placeholder:text-[#1B2A4A]/60";

  return (
    <div role="dialog" aria-modal="true" aria-label={`Muestra gratis de ${title}`} className="fixed inset-0 z-[90] overflow-y-auto bg-[#26183F]">
      {previewUrl && <BlurredPages url={previewUrl} />}
      <div className="pointer-events-none absolute inset-0 bg-[#26183F]/55" aria-hidden="true" />
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar"
        className="focus-ring fixed right-3 top-3 z-10 flex h-10 items-center gap-2 rounded-md bg-white px-3 font-ui text-xs font-semibold uppercase tracking-wide text-[#26183F] hover:bg-white/90"
      >
        <span aria-hidden="true">✕</span> <span className="hidden sm:inline">Cerrar</span>
      </button>

      <div className="relative flex min-h-full items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl border-2 border-[#E5A93C]/70 bg-[#FBF1DB] px-5 py-6 text-[#1B2A4A] shadow-2xl">
          {state === "done" ? (
            <div role="status">
              <p className="font-display text-2xl">Listo{name.trim() ? `, ${name.trim()}` : ""}, te envié la muestra</p>
              <p className="mt-2 font-ui text-sm leading-relaxed">
                Revisa tu correo (<span className="break-all font-bold">{email}</span>). Si no la ves en unos minutos, mira también la
                carpeta de promociones o de spam.
              </p>
              <button type="button" onClick={onClose} className="focus-ring mt-4 min-h-[44px] rounded-full border-2 border-[#1B2A4A]/50 px-5 py-2 font-ui text-sm font-bold">
                Volver al producto
              </button>
            </div>
          ) : unavailable ? (
            <div role="status">
              <p className="font-display text-xl">Muestra no disponible</p>
              <p className="mt-2 font-ui text-sm">{unavailable}</p>
              <button type="button" onClick={onClose} className="focus-ring mt-4 min-h-[44px] rounded-full border-2 border-[#1B2A4A]/50 px-5 py-2 font-ui text-sm font-bold">
                Volver al producto
              </button>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate>
              <p className="font-ui text-xs font-bold uppercase tracking-[0.12em] text-[#8A5A00]">Solo un paso más</p>
              <p className="mt-1 font-display text-2xl leading-tight">Mira cómo es «{title}» por dentro</p>
              <p className="mt-2 font-ui text-sm leading-relaxed">
                Escribe tu nombre y tu correo y te enviaremos la muestra de forma gratuita a tu correo.
              </p>
              <div className="mt-4 space-y-3">
                <div>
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
                    className={inputClass}
                  />
                </div>
                <div>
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
                <button
                  type="submit"
                  disabled={state === "sending"}
                  className="focus-ring min-h-[48px] w-full rounded-full bg-[#D9694A] px-6 py-3 font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#101A33] transition hover:bg-[#E8805F] disabled:opacity-60"
                >
                  {state === "sending" ? "Enviando…" : "Enviarme la muestra gratis"}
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
      </div>
    </div>
  );
}

export function SampleRequestForm({ slug, title }: { slug: string; title: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="mt-3">
      <button type="button" onClick={() => setOpen(true)} data-cta="ver-por-dentro" className={BTN_PEEK}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0" aria-hidden="true">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        Ver cómo es por dentro
      </button>
      <p className="mt-2 text-center font-ui text-xs leading-snug text-gold-pale/80">
        Muestra gratis: te llega por correo, sin costo.
      </p>
      {open && createPortal(<SampleGate slug={slug} title={title} onClose={close} />, document.body)}
    </div>
  );
}
