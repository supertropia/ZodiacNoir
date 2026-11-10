"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Parts = { days: number; hours: number; minutes: number; seconds: number };

function getParts(diff: number): Parts | null {
  if (diff <= 0) return null;
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff / 3_600_000) % 24),
    minutes: Math.floor((diff / 60_000) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

/**
 * Cuenta regresiva hasta la apertura de una página. Usa la hora del servidor (no la del dispositivo) para que
 * un reloj mal configurado no adelante ni atrase el conteo. Al llegar a cero vuelve a consultar la página cada
 * pocos segundos, así que se abre sola, sin que la persona tenga que recargar.
 */
export function ComingSoonCountdown({ targetIso, serverNowIso }: { targetIso: string; serverNowIso: string }) {
  const router = useRouter();
  // Diferencia entre el reloj del servidor y el del dispositivo, calculada una sola vez al cargar.
  const [offset] = useState(() => new Date(serverNowIso).getTime() - Date.now());
  const target = new Date(targetIso).getTime();
  const [parts, setParts] = useState<Parts | null>(() => getParts(target - (Date.now() + offset)));

  useEffect(() => {
    const id = setInterval(() => setParts(getParts(target - (Date.now() + offset))), 1000);
    return () => clearInterval(id);
  }, [target, offset]);

  const opened = parts === null;
  useEffect(() => {
    if (!opened) return;
    router.refresh();
    const id = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(id);
  }, [opened, router]);

  if (!parts) {
    return <p className="font-ui text-sm text-gold-dim">Abriendo la página…</p>;
  }

  const cells = [
    { label: "días", value: parts.days },
    { label: "hs", value: parts.hours },
    { label: "min", value: parts.minutes },
    { label: "seg", value: parts.seconds },
  ];

  return (
    <div className="mx-auto grid max-w-sm grid-cols-4 gap-2 sm:gap-3" role="timer" aria-label="Tiempo que falta para la apertura">
      {cells.map((c) => (
        <div key={c.label} className="flex min-w-0 flex-col items-center rounded-lg border border-gold/25 bg-noir-bg/40 px-1 py-2 sm:px-3">
          <span className="font-display text-2xl text-gold tabular-nums">{String(c.value).padStart(2, "0")}</span>
          <span className="font-ui text-[10px] uppercase tracking-wide text-gold-dim">{c.label}</span>
        </div>
      ))}
    </div>
  );
}
