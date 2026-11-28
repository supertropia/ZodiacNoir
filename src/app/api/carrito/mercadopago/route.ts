import { NextResponse } from "next/server";
import { abandonCartOrder, prepareCartOrder } from "@/lib/cart-orders";
import { createCartPreference } from "@/lib/cart-mercadopago";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Inicia el pago del carrito con Mercado Pago (en pesos, al dólar del día). El precio de cada producto lo calcula el
// servidor y queda fijado en el pedido; lo que mande el navegador solo decide QUÉ productos hay en el carrito.
export async function POST(req: Request) {
  let orderId: string | null = null;
  let redemptionId: string | null = null;
  try {
    const prepared = await prepareCartOrder(req, "mercadopago");
    if (!prepared.ok) return NextResponse.json({ error: prepared.error }, { status: prepared.status });
    const { order, email } = prepared.data;
    orderId = order.id;
    redemptionId = prepared.data.redemptionId;

    const preference = await createCartPreference({
      orderId: order.id,
      buyerEmail: email,
      redemptionId,
      items: order.items.map((item) => ({ id: item.productId, title: item.title, unitArs: item.unitArs ?? 0 })),
    });
    return NextResponse.json({ url: preference.initPoint });
  } catch (error) {
    if (orderId) await abandonCartOrder(orderId, redemptionId);
    console.error("Error iniciando el pago del carrito con Mercado Pago:", error);
    return NextResponse.json({ error: "No se pudo iniciar el pago." }, { status: 500 });
  }
}
