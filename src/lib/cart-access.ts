// Quién ve el carrito (solo servidor). El interruptor está en Admin › Visibilidad › «Carrito de compras»:
// visible, oculto o programado para abrirse solo en una fecha y hora (hora de Buenos Aires).
// La administración siempre ve el carrito completo, aunque esté oculto para el público: así se prueba todo antes de abrirlo.

import { isAdminEmail } from "@/lib/admin";
import { getPageState } from "@/lib/page-visibility";
import type { CartVisibility } from "@/lib/cart-shared";

/** Nunca lanza error: ante cualquier problema, el público no ve el carrito y la web sigue funcionando como siempre. */
export async function getCartVisibility(email?: string | null): Promise<CartVisibility> {
  try {
    const state = await getPageState("carrito");
    if (state.live) return "public";
  } catch {
    // Se sigue como oculto.
  }
  return isAdminEmail(email) ? "preview" : "hidden";
}

/** Para las rutas del servidor: ¿esta persona puede usar el carrito ahora mismo? */
export async function canUseCart(email?: string | null): Promise<boolean> {
  return (await getCartVisibility(email)) !== "hidden";
}
