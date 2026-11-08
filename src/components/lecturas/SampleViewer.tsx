"use client";

import { useEffect } from "react";

/**
 * Visor de ejemplos en una ventana. Con `fadeLast`, la última página se difumina y termina en puntos
 * suspensivos: se ve cómo es la lectura sin mostrar la parte más interesante.
 */
export function SampleViewer({
  title,
  images,
  fadeLast,
  onClose,
}: {
  title: string;
  images: string[];
  fadeLast: boolean;
  onClose: () => void;
}) {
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[90] flex flex-col bg-black/90"
      onClick={onClose}
    >
      <div className="flex items-center justify-between gap-4 p-4" onClick={(e) => e.stopPropagation()}>
        <p className="font-display text-lg text-white">{title}</p>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="focus-ring flex min-h-[48px] items-center gap-2 rounded-full bg-white px-5 font-ui text-sm font-semibold uppercase tracking-wide text-[#26183F] hover:bg-white/90"
        >
          <span aria-hidden="true">✕</span> Cerrar
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-10" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto max-w-2xl space-y-4">
          {images.map((src, i) => {
            const faded = fadeLast && i === images.length - 1;
            return (
              <div key={src + i} className="relative overflow-hidden rounded-lg bg-white shadow-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={`${title}, página ${i + 1} de ${images.length}`}
                  loading={i === 0 ? "eager" : "lazy"}
                  className="block h-auto w-full"
                  draggable={false}
                />
                {faded && (
                  <div className="absolute inset-x-0 bottom-0 flex h-2/3 items-end justify-center bg-gradient-to-t from-white via-white/90 to-transparent pb-6">
                    <p className="font-display text-3xl tracking-widest text-[#26183F]" aria-hidden="true">
                      …
                    </p>
                  </div>
                )}
              </div>
            );
          })}
          {fadeLast && (
            <p className="pb-4 text-center font-ui text-sm text-white/85">
              Este es un ejemplo con una persona ficticia. Tu lectura continúa con todo el análisis de tu carta.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
