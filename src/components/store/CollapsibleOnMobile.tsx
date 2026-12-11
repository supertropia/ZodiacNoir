"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Acorta un texto o una lista larga solo en el celular: muestra una parte, la difumina al final y ofrece «Ver todo».
 * En pantallas grandes se ve completo, como siempre. Si el contenido ya es corto, no pone ningún botón.
 * `maxRem` es el alto (en rem) que se muestra en el celular antes de cortar.
 */
export function CollapsibleOnMobile({
  children,
  maxRem = 14,
  moreLabel = "Ver todo",
  lessLabel = "Ver menos",
  fadeClass = "from-noir-bg",
}: {
  children: ReactNode;
  maxRem?: number;
  moreLabel?: string;
  lessLabel?: string;
  /** Color de fondo al que se difumina el corte (clase de Tailwind «from-…»). */
  fadeClass?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const limit = maxRem * parseFloat(getComputedStyle(document.documentElement).fontSize || "16");
      setOverflowing(box.scrollHeight > limit + 24);
    };
    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(box);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [maxRem]);

  const clamped = overflowing && !open;

  return (
    <div>
      <div className="relative">
        <div
          ref={boxRef}
          style={clamped ? { maxHeight: `${maxRem}rem` } : undefined}
          className={clamped ? "overflow-hidden sm:!max-h-none sm:overflow-visible" : undefined}
        >
          {children}
        </div>
        {clamped && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t ${fadeClass} to-transparent sm:hidden`}
          />
        )}
      </div>
      {overflowing && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="focus-ring mt-2 w-full rounded-full border border-gold/50 px-4 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-gold-pale transition hover:bg-gold/10 sm:hidden"
        >
          {open ? lessLabel : moreLabel}
        </button>
      )}
    </div>
  );
}
