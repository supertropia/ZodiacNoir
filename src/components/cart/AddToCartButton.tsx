"use client";

import Link from "next/link";
import { useCart } from "@/components/cart/CartProvider";

// Botón «Agregar al carrito» de la ficha de cada producto. Una vez agregado, se convierte en «Ir al carrito».
// El medio de pago (Mercado Pago o PayPal) se elige recién en el carrito.
export function AddToCartButton({ productId }: { productId: string }) {
  const { has, add, visibility } = useCart();
  const inCart = has(productId);

  return (
    <div>
      {inCart ? (
        <div className="space-y-2">
          <p className="rounded-full border border-gold/40 bg-gold/10 px-5 py-2.5 text-center font-ui text-sm font-medium text-gold-pale" role="status">
            ✓ En tu carrito
          </p>
          <Link
            href="/carrito"
            className="focus-ring block w-full rounded-full bg-gold px-5 py-2.5 text-center font-ui text-sm font-medium uppercase tracking-wide text-noir-bg hover:bg-gold-bright"
          >
            Ir al carrito
          </Link>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => add(productId)}
          className="focus-ring w-full rounded-full bg-gold px-5 py-3 text-center font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
        >
          Agregar al carrito
        </button>
      )}
      <p className="mt-2 text-center font-ui text-[11px] leading-snug text-gold-dim">
        Eliges Mercado Pago o PayPal en el carrito, al pagar.
      </p>
      {visibility === "preview" && (
        <p className="mt-1 text-center font-ui text-[11px] text-gold-dim">Solo lo ves tú: el público aún no ve el carrito.</p>
      )}
    </div>
  );
}
