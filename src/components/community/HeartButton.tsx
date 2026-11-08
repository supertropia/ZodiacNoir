"use client";

import { useState } from "react";

/** Corazón para reaccionar a una publicación o a un comentario. */
export function HeartButton({
  postId,
  commentId,
  initialCount,
  initialLiked,
  label,
}: {
  postId?: string;
  commentId?: string;
  initialCount: number;
  initialLiked: boolean;
  label: string;
}) {
  const [count, setCount] = useState(initialCount);
  const [liked, setLiked] = useState(initialLiked);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    // Respuesta inmediata en pantalla; si el servidor falla, vuelve atrás.
    const prev = { count, liked };
    setLiked(!liked);
    setCount(count + (liked ? -1 : 1));
    try {
      const res = await fetch("/api/community/hearts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, commentId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error();
      setLiked(Boolean(data.liked));
      setCount(Number(data.count));
    } catch {
      setLiked(prev.liked);
      setCount(prev.count);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={liked}
      aria-label={`${liked ? "Quitar corazón de" : "Dar corazón a"} ${label}`}
      className={`focus-ring inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-ui text-sm transition ${
        liked ? "border-wine-bright/70 bg-wine/20 text-wine-bright" : "border-gold/40 text-gold-pale hover:bg-gold/10"
      }`}
    >
      <span aria-hidden="true" className={`text-base leading-none transition ${liked ? "scale-110" : ""}`}>
        {liked ? "♥" : "♡"}
      </span>
      <span>{count}</span>
    </button>
  );
}
