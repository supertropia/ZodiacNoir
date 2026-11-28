"use client";

import { useEffect } from "react";
import { useCart } from "@/components/cart/CartProvider";

// Cuando el pago ya está confirmado, vacía el carrito de este navegador (en la cuenta ya lo vació el servidor).
export function ClearCartOnPaid({ paid, productIds }: { paid: boolean; productIds: string[] }) {
  const { ready, remove } = useCart();
  useEffect(() => {
    if (!paid || !ready) return;
    for (const id of productIds) remove(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paid, ready]);
  return null;
}
