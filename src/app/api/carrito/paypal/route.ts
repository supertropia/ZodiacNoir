import { NextResponse } from "next/server";
import { abandonCartOrder, prepareCartOrder } from "@/lib/cart-orders";
import { createPaypalOrder, getSiteUrl, isPaypalConfigured } from "@/lib/paypal";
import { canUsePaypal } from "@/lib/paypal-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Inicia el pago del carrito con PayPal (en dólares). El total lo calcula el servidor y queda fijado en el pedido.
export async function POST(req: Request) {
  let orderId: string | null = null;
  let redemptionId: string | null = null;
  try {
    if (!(await canUsePaypal())) {
      return NextResponse.json({ error: "El pago con PayPal todavía no está disponible." }, { status: 403 });
    }
    if (!isPaypalConfigured()) {
      return NextResponse.json(
        { error: "Falta configurar las credenciales de PayPal en Vercel (PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET)." },
        { status: 503 }
      );
    }

    const prepared = await prepareCartOrder(req, "paypal");
    if (!prepared.ok) return NextResponse.json({ error: prepared.error }, { status: prepared.status });
    const { order } = prepared.data;
    orderId = order.id;
    redemptionId = prepared.data.redemptionId;

    const siteUrl = getSiteUrl();
    const titles = order.items.map((i) => i.title).join(" + ");
    const paypal = await createPaypalOrder({
      amountUsd: order.totalUsd,
      description: `${titles} — Zodiac Noir`,
      customId: `cart:${order.id}`,
      returnUrl: `${siteUrl}/api/paypal/return?kind=cart&ref=${encodeURIComponent(order.id)}`,
      cancelUrl: `${siteUrl}/carrito?pago=cancelado`,
      requestId: `cart-${order.id}`,
    });
    return NextResponse.json({ url: paypal.approveUrl });
  } catch (error) {
    if (orderId) await abandonCartOrder(orderId, redemptionId);
    console.error("Error iniciando el pago del carrito con PayPal:", error);
    return NextResponse.json({ error: "No se pudo iniciar el pago con PayPal." }, { status: 502 });
  }
}
