"use client";

import Link from "next/link";
import { useCart } from "@/components/cart/CartProvider";

// Botón «Agregar al carrito» de cada producto (ficha y tarjetas de la tienda). Una vez agregado, se convierte en «Ir al carrito».
// El medio de pago (Mercado Pago o PayPal) se elige recién en el carrito.
// compact: versión de las tarjetas del listado (sin textos de ayuda).
const PRIMARY =
  "focus-ring block w-full rounded-full bg-[#B8472A] px-5 text-center font-ui text-sm font-bold uppercase tracking-wide text-white transition hover:bg-[#9E3B22]";

export function AddToCartButton({ productId, compact = false }: { productId: string; compact?: boolean }) {
  const { has, add, visibility } = useCart();
  const inCart = has(productId);

  return (
    <div>
      {inCart ? (
        <div className="space-y-2">
          <p
            className="rounded-full border border-gold/40 bg-gold/10 px-5 py-2.5 text-center font-ui text-sm font-medium text-gold-pale"
            role="status"
          >
            ✓ En tu carrito
          </p>
          <Link href="/carrito" className={`${PRIMARY} ${compact ? "py-2.5" : "py-3.5"}`}>
            Ir al carrito
          </Link>
        </div>
      ) : (
        <button type="button" onClick={() => add(productId)} className={`${PRIMARY} ${compact ? "min-h-[46px] py-2.5" : "min-h-[56px] py-3.5 text-base"}`}>
          Agregar al carrito
        </button>
      )}
      {!compact && (
        <>
          <p className="mt-2 text-center font-ui text-[11px] leading-snug text-gold-dim">
            Eliges Mercado Pago o PayPal en el carrito, al pagar.
          </p>
          {visibility === "preview" && (
            <p className="mt-1 text-center font-ui text-[11px] text-gold-dim">Solo lo ves tú: el público aún no ve el carrito.</p>
          )}
        </>
      )}
    </div>
  );
}
