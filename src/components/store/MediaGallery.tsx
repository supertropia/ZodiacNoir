"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ProductVideo } from "@/components/store/ProductVideo";
import { CoverTile, TILE_COLORS } from "@/components/store/CoverTile";

export type GallerySlide =
  | { type: "tile"; src: string; alt: string; colorIndex: number }
  | { type: "image"; src: string; alt: string }
  | { type: "video"; src: string; title: string };

const ARROW_CLASS =
  "focus-ring absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#1B2A4A] shadow-lg transition hover:bg-white";

function Arrow({ dir, onClick }: { dir: "prev" | "next"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir === "prev" ? "Imagen anterior" : "Imagen siguiente"}
      className={`${ARROW_CLASS} ${dir === "prev" ? "left-3" : "right-3"}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
        <path d={dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
      </svg>
    </button>
  );
}

/**
 * Galería de la ficha: imagen grande con flechas, miniaturas al lado (debajo en el celular) y el video como una
 * diapositiva más. Tocar una imagen la agranda en pantalla completa.
 */
export function MediaGallery({ slides, onFirstImageLoad }: { slides: GallerySlide[]; onFirstImageLoad?: () => void }) {
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const count = slides.length;
  const current = Math.min(index, Math.max(count - 1, 0));
  const slide = slides[current];
  // La portada sirve de imagen de fondo del video antes de reproducirlo (así no se ve un recuadro negro).
  const posterSrc = slides[0] && slides[0].type !== "video" ? slides[0].src : undefined;

  const go = useCallback((step: number) => setIndex((i) => (count === 0 ? 0 : (i + step + count) % count)), [count]);

  // Visor ampliado: flechas del teclado y Escape; la página de atrás no se desplaza.
  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomed(false);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [zoomed, go]);

  // Deslizar con el dedo: solo cuenta si el movimiento es claramente horizontal.
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchRef.current;
    touchRef.current = null;
    if (!start || count < 2) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx > 0 ? -1 : 1);
  };

  if (count === 0 || !slide) {
    return <div className="flex aspect-[4/5] items-center justify-center rounded-xl border border-gold/20 bg-noir-surface2 font-display text-6xl text-gold/50" aria-hidden="true" />;
  }

  return (
    <div className="flex flex-col gap-3 lg:flex-row-reverse lg:items-start">
      <div className="min-w-0 flex-1">
        <div
          className="relative overflow-hidden rounded-xl border border-gold/20 bg-noir-surface2 shadow-[0_18px_40px_-20px_rgba(38,24,63,0.45)]"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {slide.type === "tile" ? (
            <CoverTile src={slide.src} alt={slide.alt} colorIndex={slide.colorIndex} size="hero" rounded="rounded-none" />
          ) : slide.type === "image" ? (
            <button
              type="button"
              onClick={() => setZoomed(true)}
              aria-label="Ampliar la imagen"
              className="focus-ring block w-full cursor-zoom-in"
            >
              <img
                key={slide.src}
                src={slide.src}
                alt={slide.alt}
                onLoad={current === 0 ? onFirstImageLoad : undefined}
                className="mx-auto block h-auto max-h-[80vh] w-full object-contain"
              />
            </button>
          ) : (
            <div className="p-3 sm:p-5">
              <ProductVideo key={slide.src} src={slide.src} title={slide.title} poster={posterSrc} />
            </div>
          )}
          {count > 1 && (
            <>
              <Arrow dir="prev" onClick={() => go(-1)} />
              <Arrow dir="next" onClick={() => go(1)} />
              <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 font-ui text-xs text-white" aria-live="polite">
                {current + 1} / {count}
              </span>
            </>
          )}
        </div>
      </div>

      {count > 1 && (
        <ul
          aria-label="Imágenes y video del producto"
          className="flex gap-2.5 overflow-x-auto pb-1 lg:w-[76px] lg:flex-none lg:flex-col lg:overflow-visible lg:pb-0"
        >
          {slides.map((s, i) => (
            <li key={`${s.src}-${i}`} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={s.type === "video" ? "Ver el video" : i === 0 ? "Ver la portada" : `Ver la imagen ${i + 1}`}
                aria-current={i === current ? "true" : undefined}
                className={`focus-ring relative block h-[68px] w-[68px] overflow-hidden rounded-lg bg-noir-surface2 lg:h-[76px] lg:w-[76px] ${
                  i === current ? "border-[3px] border-gold-pale" : "border border-gold/30 hover:border-gold"
                }`}
              >
                {s.type === "tile" ? (
                  <span className="flex h-full w-full items-center justify-center" style={{ background: TILE_COLORS[s.colorIndex % TILE_COLORS.length] }}>
                    <img src={s.src} alt="" loading="lazy" className="h-[82%] w-auto max-w-[70%] rounded-[2px] object-contain shadow-md" />
                  </span>
                ) : s.type === "image" ? (
                  <img src={s.src} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <span className="relative flex h-full w-full flex-col items-center justify-center gap-0.5 bg-[#1B2A4A] font-ui text-[10px] font-bold uppercase text-white">
                    {posterSrc && <img src={posterSrc} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-45" />}
                    <span aria-hidden="true" className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[#E5A93C] text-xs text-[#1B2A4A]">▶</span>
                    <span className="relative">Video</span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {zoomed && slide.type === "image" && (
        <div role="dialog" aria-modal="true" aria-label="Imagen ampliada" className="fixed inset-0 z-[90] flex flex-col bg-black/95">
          <div className="flex items-center justify-between p-4">
            <span className="font-ui text-sm text-white/80">
              {current + 1} / {count}
            </span>
            <button
              type="button"
              autoFocus
              onClick={() => setZoomed(false)}
              className="focus-ring flex min-h-[48px] items-center gap-2 rounded-full bg-white px-6 font-ui text-sm font-semibold uppercase tracking-wide text-[#26183F] shadow-xl hover:bg-white/90"
            >
              <span aria-hidden="true">✕</span> Cerrar
            </button>
          </div>
          <div className="relative flex flex-1 items-center justify-center px-4 pb-6" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            <img src={slide.src} alt={slide.alt} className="max-h-full max-w-full object-contain" />
            {count > 1 && (
              <>
                <Arrow dir="prev" onClick={() => go(-1)} />
                <Arrow dir="next" onClick={() => go(1)} />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
