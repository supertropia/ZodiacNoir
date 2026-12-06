"use client";

import Link from "next/link";
import { useCart } from "@/components/cart/CartProvider";
import { BTN_PRIMARY } from "@/lib/ui-buttons";

// Botón «Agregar al carrito» de cada producto (ficha y tarjetas de la tienda). Una vez agregado, se convierte en «Ir al carrito».
// El medio de pago (Mercado Pago o PayPal) se elige recién en el carrito.
// compact: versión de las tarjetas del listado (sin textos de ayuda).
export function AddToCartButton({ productId, compact = false }: { productId: string; compact?: boolean }) {
  const { has, add, visibility } = useCart();
  const inCart = has(productId);

  return (
    <div>
      {inCart ? (
        <div className="space-y-2">
          <p
            className="rounded-full border-2 border-[#E5A93C]/70 bg-[#FBF1DB] px-5 py-3 text-center font-ui text-sm font-bold text-[#1B2A4A]"
            role="status"
          >
            ✓ En tu carrito
          </p>
          <Link href="/carrito" className={BTN_PRIMARY}>
            Ir al carrito
          </Link>
        </div>
      ) : (
        <button type="button" onClick={() => add(productId)} className={BTN_PRIMARY}>
          Agregar al carrito
        </button>
      )}
      {!compact && (
        <>
          <p className="mt-2.5 text-center font-ui text-xs leading-snug text-gold-pale/80">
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
