"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/components/cart/CartProvider";

// Botón flotante «Ir al carrito», siempre a mano mientras hay productos en el carrito.
// La administración lo ve siempre (con la aclaración de que el público todavía no ve el carrito).
export function CartFloatingButton() {
  const { enabled, visibility, count, ready, promptOpen } = useCart();
  const pathname = usePathname() || "/";

  if (!enabled || !ready) return null;
  // No se muestra donde estorba o sobra: el panel, el propio carrito y el ingreso.
  if (pathname.startsWith("/admin") || pathname.startsWith("/carrito") || pathname.startsWith("/ingresar")) return null;
  // Para el público solo aparece cuando hay algo en el carrito (la administración lo ve siempre).
  if (count === 0 && visibility !== "preview") return null;
  // Mientras el recuadro de ingreso está abierto, ocupa ese lugar.
  if (promptOpen) return null;

  return (
    <Link
      href="/carrito"
      aria-label={`Ir al carrito, ${count} ${count === 1 ? "producto" : "productos"}`}
      className="focus-ring fixed bottom-5 right-4 z-40 flex items-center gap-2.5 rounded-full border-2 border-gold-bright bg-gold px-5 py-3 font-ui text-sm font-semibold uppercase tracking-wide text-noir-bg shadow-lg transition hover:bg-gold-bright sm:right-6"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
        <circle cx="9" cy="20" r="1.4" />
        <circle cx="18" cy="20" r="1.4" />
        <path d="M2 3h3l2.4 12.2a1.5 1.5 0 0 0 1.5 1.2h8.7a1.5 1.5 0 0 0 1.5-1.1L21 8H6" />
      </svg>
      <span>Ir al carrito</span>
      <span className="flex h-6 min-w-[1.5rem] items-center justify-center rounded-full bg-noir-bg px-1.5 text-xs text-gold-pale">{count}</span>
      {visibility === "preview" && <span className="sr-only">(vista previa: solo la ve la administración)</span>}
    </Link>
  );
}
