"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Reproductor del video de presentación de un producto.
 * Se adapta a la forma del video: los horizontales ocupan el ancho de la ficha y los verticales (tipo reel)
 * quedan en una columna angosta, para que no aparezcan enormes franjas negras a los costados.
 */
export function ProductVideo({ src, title, autoPlay = false }: { src: string; title: string; autoPlay?: boolean }) {
  const [vertical, setVertical] = useState(false);
  const [failed, setFailed] = useState(false);
  // Mientras el video no esté reproduciéndose por primera vez, se muestra un botón de play grande al centro.
  const [started, setStarted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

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

  if (failed) {
    return (
      <p className="rounded-xl border border-gold/25 bg-gold/5 px-4 py-3 text-center font-ui text-sm text-gold-pale">
        No pudimos cargar el video en este momento. Vuelve a intentarlo en unos minutos.
      </p>
    );
  }

  // "#t=0.1" hace que los celulares muestren un primer cuadro del video en lugar de un recuadro negro.
  const videoSrc = src.includes("#") ? src : `${src}#t=0.1`;

  return (
    <div className={`relative mx-auto w-full ${vertical ? "max-w-xs sm:max-w-sm" : "max-w-3xl"}`}>
      <video
        ref={videoRef}
        src={videoSrc}
        controls
        playsInline
        preload="metadata"
        controlsList="nodownload noplaybackrate"
        disablePictureInPicture
        aria-label={`Video de presentación: ${title}`}
        onContextMenu={(e) => e.preventDefault()}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (v.videoWidth && v.videoHeight) setVertical(v.videoHeight > v.videoWidth);
        }}
        onPlay={() => setStarted(true)}
        onError={() => setFailed(true)}
        className="block max-h-[75vh] w-full rounded-2xl border border-gold/30 bg-black shadow-[0_18px_40px_-20px_rgba(38,24,63,0.45)]"
      />
      {!started && (
        <button
          type="button"
          onClick={playNow}
          aria-label={`Reproducir el video: ${title}`}
          className="focus-ring absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-3xl text-[#7A1F38] shadow-xl transition hover:scale-105"
        >
          <span aria-hidden="true" className="ml-1">▶</span>
        </button>
      )}
    </div>
  );
}
