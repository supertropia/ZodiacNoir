"use client";

import { useEffect, useRef, useState } from "react";

type FullscreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

/**
 * Reproductor del video de presentación de un producto.
 * Respeta la forma real de cada video: uno vertical (tipo reel) se muestra vertical, en una columna angosta y alta;
 * uno horizontal ocupa todo el ancho y trae un botón con una manito que invita a verlo en pantalla completa.
 */
export function ProductVideo({ src, title, autoPlay = false, poster }: { src: string; title: string; autoPlay?: boolean; poster?: string }) {
  // Medidas reales del video, que se conocen cuando el navegador lee sus datos. Hasta entonces se reserva un espacio 16:9.
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [failed, setFailed] = useState(false);
  // Mientras el video no esté reproduciéndose por primera vez, se muestra un botón de play grande al centro.
  const [started, setStarted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const vertical = size ? size.h > size.w : false;

  // Si se abrió tocando una miniatura, arranca solo. Si el navegador no lo permite, queda el botón de play.
  useEffect(() => {
    if (!autoPlay) return;
    const v = videoRef.current;
    if (!v) return;
    const p = v.play();
    if (p && typeof p.catch === "function") p.catch(() => undefined);
  }, [autoPlay, src]);

  const playNow = () => {
    const v = videoRef.current;
    if (!v) return;
    const p = v.play();
    if (p && typeof p.catch === "function") p.catch(() => undefined);
  };

  // Pantalla completa. En el celular, además, intenta poner la pantalla en horizontal.
  const goFullscreen = () => {
    const v = videoRef.current as FullscreenVideo | null;
    if (!v) return;
    const p = v.play();
    if (p && typeof p.catch === "function") p.catch(() => undefined);
    if (typeof v.requestFullscreen === "function") {
      v.requestFullscreen()
        .then(() => {
          try {
            const orientation = screen.orientation as unknown as { lock?: (o: string) => Promise<void> } | undefined;
            const locked = orientation?.lock?.("landscape");
            if (locked) locked.catch(() => undefined);
          } catch {
            /* no todos los navegadores lo permiten */
          }
        })
        .catch(() => undefined);
    } else if (typeof v.webkitEnterFullscreen === "function") {
      v.webkitEnterFullscreen();
    }
  };

  if (failed) {
    return (
      <p className="rounded-xl border border-gold/25 bg-gold/5 px-4 py-3 text-center font-ui text-sm text-gold-pale">
        No pudimos cargar el video en este momento. Vuelve a intentarlo en unos minutos.
      </p>
    );
  }

  // "#t=0.1" hace que los celulares muestren un primer cuadro del video en lugar de un recuadro negro.
  const videoSrc = src.includes("#") ? src : `${src}#t=0.1`;

  // La caja tiene la forma exacta del video. El vertical se limita en alto (así no ocupa toda la pantalla) y su ancho sale de esa altura.
  const ratio = size ? size.w / size.h : 16 / 9;
  const boxStyle = vertical
    ? { aspectRatio: `${ratio}`, width: `min(100%, calc(min(72vh, 580px) * ${ratio}))` }
    : { aspectRatio: `${ratio}`, width: "100%" };

  return (
    <div className="mx-auto w-full">
      <div className="relative mx-auto" style={boxStyle}>
        <video
          ref={videoRef}
          src={videoSrc}
          controls
          playsInline
          preload="metadata"
          poster={poster}
          controlsList="nodownload noplaybackrate"
          disablePictureInPicture
          aria-label={`Video de presentación: ${title}`}
          onContextMenu={(e) => e.preventDefault()}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (v.videoWidth && v.videoHeight) setSize({ w: v.videoWidth, h: v.videoHeight });
          }}
          onPlay={() => setStarted(true)}
          onError={() => setFailed(true)}
          className="block h-full w-full rounded-2xl border border-gold/30 bg-black object-contain shadow-[0_18px_40px_-20px_rgba(38,24,63,0.45)]"
        />
        {!started && (
          <button
            type="button"
            onClick={playNow}
            aria-label={`Reproducir el video: ${title}`}
            className="focus-ring group absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-gradient-to-t from-black/70 via-black/25 to-black/10 transition hover:from-black/60"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E5A93C] text-2xl text-[#1B2A4A] shadow-xl ring-4 ring-white/30 transition group-hover:scale-105">
              <span aria-hidden="true" className="ml-1">▶</span>
            </span>
            <span className="rounded-full bg-black/55 px-4 py-1.5 font-ui text-xs font-bold uppercase tracking-[0.12em] text-white">
              Ver el video
            </span>
          </button>
        )}
      </div>
      {size && !vertical && (
        <button
          type="button"
          onClick={goFullscreen}
          className="focus-ring mx-auto mt-3 flex min-h-[44px] items-center gap-2 rounded-full border border-[#E5A93C]/70 px-5 py-2 font-ui text-sm font-medium text-gold-pale transition hover:bg-gold/10"
        >
          <span aria-hidden="true" className="text-base leading-none">⤢</span>
          Ver en pantalla completa
        </button>
      )}
    </div>
  );
}
