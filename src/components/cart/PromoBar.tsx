"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/cart/CartProvider";
import { formatRemaining } from "@/lib/cart-shared";

// Barrita amarilla con cuenta regresiva para un producto en promoción («Black Friday · termina en 1 d 04:12:33»).
// Al llegar a cero, avisa que el precio vuelve al de lista y se recarga la página con los precios nuevos.
// El precio real lo decide siempre el servidor al cobrar: esta barra solo lo muestra.
export function PromoBar({ name, endsAt, className = "" }: { name: string; endsAt: string; className?: string }) {
  const { now } = useCart();
  const router = useRouter();
  const end = new Date(endsAt).getTime();
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (!Number.isFinite(end)) return;
    let refreshed = false;
    const tick = () => {
      const left = end - now();
      setRemaining(left);
      if (left <= 0 && !refreshed) {
        refreshed = true;
        router.refresh();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [end, now, router]);

  if (!Number.isFinite(end)) return null;

  const finished = remaining !== null && remaining <= 0;
  return (
    <p
      role="timer"
      className={`rounded-lg bg-[#FFD84D] px-3 py-1.5 font-ui text-xs font-semibold text-[#2B2100] ${className}`}
    >
      {finished ? (
        <>La oferta {name} terminó: el precio vuelve al de lista.</>
      ) : (
        <>
          {name} · termina en{" "}
          <span className="tabular-nums">{remaining === null ? "…" : formatRemaining(remaining)}</span>
        </>
      )}
    </p>
  );
}
