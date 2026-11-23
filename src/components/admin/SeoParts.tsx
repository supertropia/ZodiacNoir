"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SEO_LIMITS, type SeoCheck } from "@/lib/seo";

// Piezas que comparten todos los formularios con SEO del panel (artículos, productos y páginas).

/** Campos de la sección SEO: más grandes, con fondo propio y borde marcado para distinguirlos a simple vista. */
export const seoInputClass =
  "w-full rounded-lg border-2 border-gold/60 bg-noir-bg px-4 py-3 font-ui text-base text-gold-pale placeholder:text-gold-dim/70 focus:border-gold-bright focus:outline-none focus:ring-4 focus:ring-gold/25";

/** Cada campo de la sección SEO va en su propia tarjeta numerada, con el nombre bien visible. */
export function SeoField({
  step,
  label,
  htmlFor,
  help,
  children,
}: {
  step: number;
  label: string;
  htmlFor?: string;
  help?: string;
  children: ReactNode;
}) {
  const labelClassName = "block font-ui text-base font-semibold leading-snug text-gold-pale";
  return (
    <div className="rounded-xl border border-gold/35 border-l-4 border-l-gold bg-noir-bg p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold font-ui text-sm font-semibold text-noir-bg"
        >
          {step}
        </span>
        <div className="min-w-0">
          {htmlFor ? (
            <label htmlFor={htmlFor} className={labelClassName}>
              {label}
            </label>
          ) : (
            <p className={labelClassName}>{label}</p>
          )}
          {help && <p className="mt-1 font-ui text-sm leading-relaxed text-gold-dim">{help}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

/** Contador de caracteres: se pone rojo cuando se pasa del largo recomendado. */
export function CharCounter({ current, limit, text }: { current: number; limit: number; text: string }) {
  const over = current > limit;
  return (
    <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-ui text-sm">
      <span
        className={`rounded-full px-3 py-0.5 font-semibold ${
          over ? "bg-wine/15 text-wine-bright" : "bg-gold/15 text-gold-pale"
        }`}
      >
        {current} / {limit}
      </span>
      <span className={over ? "text-wine-bright" : "text-gold-dim"}>{text}</span>
    </p>
  );
}

/** Simulación de cómo se verá el resultado en Google (los textos largos se cortan con «…»). */
export function GooglePreview({
  crumb,
  title,
  description,
  emptyTitle,
  emptyDescription,
}: {
  /** Lo que va después de zodiacnoirweb.com en la línea verde, por ejemplo «tienda › mi-libro». */
  crumb: string;
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
}) {
  const shownTitle =
    title.length > SEO_LIMITS.metaTitleIdeal ? `${title.slice(0, SEO_LIMITS.metaTitleIdeal).trimEnd()}…` : title;
  const shownDescription =
    description.length > SEO_LIMITS.metaDescriptionIdeal
      ? `${description.slice(0, SEO_LIMITS.metaDescriptionIdeal).trimEnd()}…`
      : description;

  return (
    <div className="rounded-xl border-2 border-dashed border-gold/60 bg-white p-4 dark:bg-noir-surface sm:p-5">
      <p className="mb-3 inline-block rounded-full bg-gold/15 px-3 py-1 font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale">
        Vista previa · Así se vería en Google
      </p>
      <p className="truncate font-ui text-sm text-[#4d5156] dark:text-gold-dim">zodiacnoirweb.com{crumb ? ` › ${crumb}` : ""}</p>
      <p className="mt-1 font-ui text-xl leading-snug text-[#1a0dab] dark:text-[#8AB4F8]">{shownTitle || emptyTitle}</p>
      <p className="mt-1 font-ui text-sm leading-snug text-[#4d5156] dark:text-gold-pale/80">
        {shownDescription || emptyDescription}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Botón «Corregir»: lleva al campo que falta y lo marca
// ---------------------------------------------------------------------------

// Para cada punto de la lista de control, dónde está el campo que hay que completar.
// Se prueba cada identificador en orden y se usa el primero que exista en la pantalla.
const FIX_TARGETS: Record<string, string[]> = {
  keyword: ["focusKeyword"],
  "kw-title": ["title"],
  "kw-meta-title": ["metaTitle"],
  "meta-title-length": ["metaTitle"],
  "kw-meta-description": ["metaDescription"],
  "meta-description-length": ["metaDescription"],
  "kw-slug": ["slug"],
  "kw-first-paragraph": ["content"],
  "kw-h2": ["content"],
  "h2-count": ["content"],
  "word-count": ["content"],
  "internal-links": ["content"],
  "body-img-alt": ["content"],
  cover: ["coverImage", "shareImage", "img-tarjeta-heading"],
  "cover-alt": ["coverImageAlt"],
  "description-length": ["descripcion-heading"],
  audience: ["audienceText"],
  highlights: ["tarjetas-heading"],
  faq: ["faq-q-0", "product-seo-heading"],
  tags: ["tags"],
  gallery: ["capturas-heading"],
  purchase: ["precio-heading"],
};

const FLASH_CLASSES = ["outline", "outline-4", "outline-offset-4", "outline-gold-bright", "rounded-lg"];

function findTarget(ids: string[]): HTMLElement | null {
  for (const id of ids) {
    const byId = document.getElementById(id);
    if (byId) return byId;
    const byLabel = document.querySelector<HTMLElement>(`label[for="${id}"]`);
    if (byLabel) return byLabel;
  }
  return null;
}

/** Se desplaza hasta el campo, lo resalta un momento y deja el cursor adentro para escribir. */
export function jumpToField(checkId: string): boolean {
  const ids = FIX_TARGETS[checkId];
  if (!ids) return false;
  const target = findTarget(ids);
  if (!target) return false;

  target.scrollIntoView({ behavior: "smooth", block: "center" });
  target.classList.add(...FLASH_CLASSES);
  window.setTimeout(() => target.classList.remove(...FLASH_CLASSES), 2600);

  const sel = "input, textarea, select, [contenteditable='true']";
  const focusable = target.matches(sel)
    ? target
    : (target.querySelector<HTMLElement>(sel) ?? target.nextElementSibling?.querySelector<HTMLElement>(sel) ?? null);
  if (focusable) window.setTimeout(() => focusable.focus({ preventScroll: true }), 350);
  return true;
}

const CHECK_MARK: Record<SeoCheck["status"], { symbol: string; badge: string; row: string; label: string }> = {
  ok: {
    symbol: "✓",
    badge: "bg-green-700 text-white dark:bg-green-500 dark:text-black",
    row: "border-green-700/40 bg-green-700/10 dark:border-green-400/40",
    label: "Correcto",
  },
  warn: {
    symbol: "!",
    badge: "bg-gold text-noir-bg",
    row: "border-gold/50 bg-gold/10",
    label: "Mejorable",
  },
  todo: {
    symbol: "○",
    badge: "bg-gold-dim text-noir-bg",
    row: "border-gold/25 bg-noir-surface/60",
    label: "Pendiente",
  },
};

/** Lista de control en vivo: se recalcula en cada cambio del formulario. Cada punto pendiente tiene su botón «Corregir». */
export function SeoChecklist({ checks }: { checks: SeoCheck[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  // Se activa al pulsar «Corregir»: queda un botón flotante para volver a esta lista desde donde estés.
  const [fixing, setFixing] = useState(false);
  // true cuando la lista de control se ve en pantalla (entonces el botón de regreso no hace falta).
  const [listVisible, setListVisible] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const el = rootRef.current;
    if (!fixing || !el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setListVisible(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fixing]);

  function backToChecklist() {
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setFixing(false);
    setListVisible(true);
  }

  const okCount = checks.filter((c) => c.status === "ok").length;
  const percent = checks.length > 0 ? Math.round((okCount / checks.length) * 100) : 0;
  return (
    <div ref={rootRef} className="scroll-mt-24 rounded-xl border-2 border-gold/60 bg-noir-bg p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-ui text-base font-semibold text-gold-pale">Lista de control SEO</p>
        <span className="rounded-full bg-gold/15 px-3 py-0.5 font-ui text-sm font-semibold text-gold-pale">
          {okCount} de {checks.length} en orden
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label="Avance de la lista de control SEO"
        className="mt-3 h-2 overflow-hidden rounded-full bg-gold/20"
      >
        <div className="h-2 rounded-full bg-gold transition-all" style={{ width: `${percent}%` }} />
      </div>
      <ul className="mt-4 space-y-2">
        {checks.map((check) => {
          const mark = CHECK_MARK[check.status];
          const canFix = check.status !== "ok" && Boolean(FIX_TARGETS[check.id]);
          return (
            <li key={check.id} className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 ${mark.row}`}>
              <span
                aria-label={mark.label}
                role="img"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-ui text-sm font-bold ${mark.badge}`}
              >
                {mark.symbol}
              </span>
              <span className="min-w-0 flex-1 font-ui text-base font-medium text-gold-pale">
                {check.label}
                {check.hint && <span className="mt-0.5 block text-sm font-normal text-gold-dim">{check.hint}</span>}
              </span>
              {canFix && (
                <button
                  type="button"
                  onClick={() => {
                    if (jumpToField(check.id)) setFixing(true);
                  }}
                  className="focus-ring shrink-0 rounded-full border-2 border-gold bg-gold/15 px-3 py-1 font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale transition hover:bg-gold hover:text-noir-bg"
                >
                  Corregir
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {mounted &&
        fixing &&
        !listVisible &&
        createPortal(
          <button
            type="button"
            onClick={backToChecklist}
            className="focus-ring fixed bottom-24 right-4 z-[70] flex items-center gap-2 rounded-full border-2 border-gold-bright bg-noir-bg px-5 py-3 font-ui text-sm font-semibold uppercase tracking-wide text-gold-pale shadow-lg transition hover:bg-gold hover:text-noir-bg sm:right-6"
          >
            <span aria-hidden="true">↑</span> Volver a la lista SEO
          </button>,
          document.body
        )}
    </div>
  );
}
