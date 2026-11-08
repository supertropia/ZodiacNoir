"use client";

import { useState } from "react";
import { youtubeEmbedUrl, youtubeThumbnail } from "@/lib/youtube";

/**
 * Video de YouTube del artículo. Se ve como una miniatura grande con botón de play y recién al tocarla se carga
 * el reproductor (así la página no se vuelve más lenta).
 */
export function ArticleVideo({ videoId, title }: { videoId: string; title: string }) {
  const [playing, setPlaying] = useState(false);

  return (
    <section aria-label="Video del artículo" className="mt-10">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-gold/30 bg-black shadow-[0_18px_40px_-20px_rgba(38,24,63,0.5)]">
        {playing ? (
          <iframe
            src={youtubeEmbedUrl(videoId, true)}
            title={`Video: ${title}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Reproducir el video: ${title}`}
            className="focus-ring group absolute inset-0 block h-full w-full text-left"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={youtubeThumbnail(videoId)} alt="" loading="lazy" className="h-full w-full object-cover" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" aria-hidden="true" />
            <span
              className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-3xl text-[#7A1F38] shadow-xl transition group-hover:scale-105"
              aria-hidden="true"
            >
              ▶
            </span>
            <span className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
              <span className="block font-ui text-[11px] uppercase tracking-widest text-white/85">Video</span>
              <span className="mt-1 block font-display text-lg leading-snug text-white sm:text-xl">Mira este tema en video</span>
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
