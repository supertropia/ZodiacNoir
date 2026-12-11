"use client";

import { useEffect } from "react";

// Cuando alguien llega con un enlace que apunta a una parte de la tienda (por ejemplo /tienda#seccion-imprimibles),
// deja la página "clavada" en esa sección. Las imágenes de arriba terminan de cargar un instante después y
// pueden correr el contenido, por eso se vuelve a acomodar unas veces durante el primer segundo y medio.
// Si la persona mueve la página con el dedo o la rueda antes de eso, deja de acomodar para no pelear con ella.
export function ScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (!id) return;
    let stopped = false;
    const stop = () => {
      stopped = true;
    };
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchmove", stop, { passive: true });
    window.addEventListener("keydown", stop);
    const go = () => {
      if (stopped) return;
      document.getElementById(id)?.scrollIntoView({ block: "start" });
    };
    const timers = [0, 250, 600, 1000, 1500].map((ms) => window.setTimeout(go, ms));
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
      window.removeEventListener("keydown", stop);
    };
  }, []);
  return null;
}
