// Mercado Pago (Checkout Pro) para el carrito: una sola preferencia con todos los productos.
// Cada producto lleva su precio final en pesos (ya con los descuentos) y la preferencia vence a los 30 minutos,
// así nadie puede pagar horas después con el precio de una oferta que ya terminó.

const MP_API_BASE = "https://api.mercadopago.com";
const EXPIRES_MINUTES = 30;

function getSiteUrl(): string {
  return process.env.NEXTAUTH_URL || "https://zodiacnoirweb.com";
}

/** "2026-11-27T21:00:00.000+00:00": el formato con desfase que pide Mercado Pago. */
function mpDate(date: Date): string {
  return date.toISOString().replace("Z", "+00:00");
}

export async function createCartPreference(params: {
  orderId: string;
  items: { id: string; title: string; unitArs: number }[];
  buyerEmail: string;
  redemptionId: string | null;
}): Promise<{ id: string; initPoint: string }> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) throw new Error("Falta la variable de entorno MERCADOPAGO_ACCESS_TOKEN");
  const siteUrl = getSiteUrl();

  const body: Record<string, unknown> = {
    items: params.items.map((item) => ({
      id: item.id,
      title: item.title.slice(0, 120),
      quantity: 1,
      currency_id: "ARS",
      unit_price: item.unitArs,
    })),
    external_reference: `cart:${params.orderId}`,
    payer: { email: params.buyerEmail },
    metadata: { cart_order_id: params.orderId, ...(params.redemptionId ? { redemption_id: params.redemptionId } : {}) },
    back_urls: {
      success: `${siteUrl}/carrito/gracias?pedido=${encodeURIComponent(params.orderId)}`,
      pending: `${siteUrl}/carrito/gracias?pedido=${encodeURIComponent(params.orderId)}`,
      failure: `${siteUrl}/carrito?pago=error`,
    },
    auto_return: "approved",
    notification_url: `${siteUrl}/api/mercadopago/webhook`,
  };

  const send = (payload: Record<string, unknown>) =>
    fetch(`${MP_API_BASE}/checkout/preferences`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });

  const now = new Date();
  const expiry = {
    expires: true,
    expiration_date_from: mpDate(now),
    expiration_date_to: mpDate(new Date(now.getTime() + EXPIRES_MINUTES * 60 * 1000)),
  };

  // Si Mercado Pago rechazara el vencimiento por algún motivo, se reintenta sin él para que el pago nunca deje de funcionar.
  let res = await send({ ...body, ...expiry });
  if (!res.ok) {
    console.error("Mercado Pago rechazó la preferencia con vencimiento, reintentando sin él:", res.status, await res.text());
    res = await send(body);
  }
  if (!res.ok) {
    console.error("Error creando la preferencia del carrito en Mercado Pago:", res.status, await res.text());
    throw new Error("No se pudo crear la preferencia de pago en Mercado Pago.");
  }
  const data = await res.json();
  return { id: data.id, initPoint: data.init_point };
}
