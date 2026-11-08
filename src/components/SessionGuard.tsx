"use client";

import { useEffect } from "react";
import { signOut } from "next-auth/react";
import {
  AWAY_LIMIT_MS,
  TAB_ALIVE_KEY,
  msSinceLastSeen,
  readRememberChoice,
  touchLastSeen,
} from "@/lib/remember-device";

/**
 * No muestra nada. Cumple la casilla «Recordarme en este equipo» del ingreso:
 * si la persona la desmarcó y volvió a abrir el sitio después de haber cerrado el navegador
 * (más de 30 minutos sin tenerlo abierto), se cierra su sesión. Si la dejó marcada, no hace nada.
 */
export function SessionGuard() {
  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      let freshTab = true;
      try {
        // Si esta pestaña ya estaba abierta, la persona no cerró el navegador.
        freshTab = !window.sessionStorage.getItem(TAB_ALIVE_KEY);
        window.sessionStorage.setItem(TAB_ALIVE_KEY, "1");
      } catch {
        freshTab = true;
      }

      const away = msSinceLastSeen();
      touchLastSeen();
      if (readRememberChoice() || !freshTab || away < AWAY_LIMIT_MS) return;

      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        const data = (await res.json().catch(() => null)) as { user?: unknown } | null;
        if (!data?.user || cancelled) return;
        await signOut({ redirect: false });
        if (!cancelled) window.location.reload();
      } catch {
        // Si algo falla, la sesión simplemente sigue como estaba.
      }
    };

    check();

    // Mientras el sitio está abierto, se anota cada minuto para saber cuándo fue la última vez.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") touchLastSeen();
    }, 60 * 1000);
    const onHide = () => touchLastSeen();
    window.addEventListener("pagehide", onHide);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("pagehide", onHide);
    };
  }, []);

  return null;
}
