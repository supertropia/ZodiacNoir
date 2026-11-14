"use client";

import { useEffect, useState } from "react";

/** Botón flotante «Ir arriba»: aparece en cuanto se baja un poco en cualquier pantalla del panel. */
export function FloatingTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Ir arriba"
      className="focus-ring fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full border-2 border-gold-bright bg-gold px-5 py-3 font-ui text-sm font-semibold uppercase tracking-wide text-noir-bg shadow-lg transition hover:bg-gold-bright"
    >
      <span aria-hidden="true">↑</span> Ir arriba
    </button>
  );
}
