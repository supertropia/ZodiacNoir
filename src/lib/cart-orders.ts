// Pedidos del carrito (solo servidor): crear el pedido con los precios fijados, confirmarlo cuando el pago se verifica
// y marcarlo como devuelto.
//
// Reglas que se respetan acá:
//  - Los precios se calculan en el servidor (ver cart.ts) y quedan guardados en el pedido: lo que se cobra no se puede cambiar desde el navegador.
//  - Para pagar hay que haber iniciado sesión (así cada compra queda asociada a un correo).
//  - Un pedido se confirma UNA sola vez, aunque Mercado Pago o PayPal avisen varias veces.
//  - Cada producto comprado queda como una compra («Purchase») para que las descargas, «Mi cuenta» y Ventas sigan funcionando.

import type { CartOrder, CartOrderItem } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canUseCart } from "@/lib/cart-access";
import { resolveCart } from "@/lib/cart";
import { cleanCartIds } from "@/lib/cart-shared";
import { sendCartDownloadEmail } from "@/lib/cart-email";
import { sendSaleAlert } from "@/lib/sale-alert";
import {
  CODE_INVALID_MESSAGE,
  CODE_RATE_LIMIT_MESSAGE,
  checkCode,
  isSameOrigin,
  markRedemptionPaid,
  releaseRedemption,
  reserveCodeUse,
} from "@/lib/discount-codes";

export type Provider = "mercadopago" | "paypal";
export type PreparedOrder = { order: CartOrder & { items: CartOrderItem[] }; redemptionId: string | null; email: string };
export type PrepareResult = { ok: true; data: PreparedOrder } | { ok: false; status: number; error: string };

function fail(status: number, error: string): PrepareResult {
  return { ok: false, status, error };
}

/**
 * Valida lo que llega del carrito y crea el pedido (todavía sin pagar) con los precios finales.
 * Si se usó un código de descuento, reserva su uso (se libera solo si el pago no se completa).
 */
export async function prepareCartOrder(req: Request, provider: Provider): Promise<PrepareResult> {
  if (!isSameOrigin(req)) return fail(403, "No pudimos procesar el pedido.");

  const session = await getServerSession(authOptions);
  const email = session?.user?.email ?? null;
  if (!email) return fail(401, "Ingresa a tu cuenta para pagar.");
  if (!(await canUseCart(email))) return fail(403, "El carrito todavía no está disponible.");

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const ids = cleanCartIds(body?.ids);
  if (ids.length === 0) return fail(400, "Tu carrito está vacío.");
  const rawCode = typeof body?.code === "string" ? body.code.trim() : "";

  let resolved = await resolveCart(ids, { email });
  const owned = resolved.summary.lines.filter((l) => l.status === "owned");
  const gone = resolved.summary.lines.filter((l) => l.status === "unavailable");
  if (owned.length > 0 || gone.length > 0) {
    const parts: string[] = [];
    if (owned.length > 0) parts.push(`ya compraste ${owned.map((l) => `«${l.title}»`).join(", ")}`);
    if (gone.length > 0) parts.push("algún producto ya no está disponible");
    return fail(409, `Tu carrito cambió: ${parts.join(" y ")}. Revísalo y vuelve a intentarlo.`);
  }

  // Código de descuento: se comprueba acá, en el servidor. Se suma a los demás descuentos.
  let codePct = 0;
  let codeInfo: { codeId: string; email: string | null } | null = null;
  if (rawCode) {
    const check = await checkCode(req, rawCode, body?.email, email);
    if (!check.ok) return fail(check.limited ? 429 : 400, check.limited ? CODE_RATE_LIMIT_MESSAGE : CODE_INVALID_MESSAGE);
    codePct = check.pct;
    codeInfo = { codeId: check.codeId, email: check.email };
    resolved = await resolveCart(ids, { email, codePct });
  }

  const { summary, quote } = resolved;
  if (summary.payableCount === 0) return fail(400, "Tu carrito está vacío.");
  if (provider === "mercadopago" && (!quote || summary.totalArs === null)) {
    return fail(503, "No pudimos obtener la cotización del dólar en este momento. Inténtalo de nuevo en unos minutos.");
  }

  const isMp = provider === "mercadopago";
  const order = await prisma.cartOrder.create({
    data: {
      email,
      provider,
      status: "pending",
      totalUsd: summary.totalUsd,
      totalArs: isMp ? summary.totalArs : null,
      exchangeRate: isMp ? quote?.rate ?? null : null,
      codePct,
      items: {
        create: summary.lines.map((l) => ({
          productId: l.id,
          title: l.title,
          listUsd: l.listUsd,
          campaignPct: l.campaign?.pct ?? 0,
          memberPct: l.memberPct,
          codePct: l.codePct,
          unitUsd: l.unitUsd,
          unitArs: isMp ? l.unitArs : null,
        })),
      },
    },
    include: { items: true },
  });

  let redemptionId: string | null = null;
  if (codeInfo) {
    // El uso del código queda asociado al primer producto del pedido (así lo muestran Ventas y Estadísticas de códigos).
    const reserved = await reserveCodeUse({
      codeId: codeInfo.codeId,
      email: codeInfo.email,
      kind: "product",
      refId: summary.lines[0].id,
    });
    if (!reserved.ok) {
      await prisma.cartOrder.delete({ where: { id: order.id } }).catch(() => undefined);
      return fail(400, CODE_INVALID_MESSAGE);
    }
    redemptionId = reserved.redemptionId;
    await prisma.cartOrder.update({ where: { id: order.id }, data: { redemptionId } });
  }

  return { ok: true, data: { order, redemptionId, email } };
}

/** Si el pago no llegó a iniciarse: se cancela el pedido y se devuelve el uso del código. */
export async function abandonCartOrder(orderId: string, redemptionId: string | null): Promise<void> {
  await prisma.cartOrder.updateMany({ where: { id: orderId, status: "pending" }, data: { status: "cancelled" } }).catch(() => undefined);
  if (redemptionId) await releaseRedemption(redemptionId).catch(() => undefined);
}

/**
 * Da el pedido por pagado. Se llama SOLO cuando el pago ya fue verificado contra Mercado Pago o PayPal.
 * Es seguro llamarla varias veces: el pedido se confirma una sola vez y el correo sale una sola vez.
 */
export async function fulfillCartOrder(
  orderId: string,
  info: { provider: Provider; paymentRef: string }
): Promise<"paid" | "already" | "missing"> {
  const order = await prisma.cartOrder.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) return "missing";

  const claim = await prisma.cartOrder.updateMany({
    where: { id: orderId, status: { in: ["pending", "cancelled"] } },
    data: {
      status: "paid",
      paidAt: new Date(),
      provider: info.provider,
      ...(info.provider === "mercadopago" ? { mercadoPagoPaymentId: info.paymentRef } : { paypalOrderId: info.paymentRef }),
    },
  });
  if (claim.count !== 1) return "already";

  // Una compra por producto. El ID del pago lleva el del producto al final porque un mismo pago compra varios.
  for (const item of order.items) {
    const key = `${info.paymentRef}:${item.productId}`;
    try {
      await prisma.purchase.upsert({
        where: info.provider === "mercadopago" ? { mercadoPagoPaymentId: key } : { paypalOrderId: key },
        update: { status: "paid", cartOrderId: order.id },
        create: {
          email: order.email,
          productId: item.productId,
          provider: info.provider,
          ...(info.provider === "mercadopago" ? { mercadoPagoPaymentId: key } : { paypalOrderId: key }),
          status: "paid",
          cartOrderId: order.id,
        },
      });
    } catch (error) {
      console.error("No se pudo registrar una compra del carrito:", { orderId, productId: item.productId }, error);
    }
  }

  if (order.redemptionId && order.items[0]) {
    await markRedemptionPaid(order.redemptionId, { kind: "product", refId: order.items[0].productId });
  }

  const productIds = order.items.map((i) => i.productId);
  await prisma.cartItem.deleteMany({ where: { email: order.email, productId: { in: productIds } } }).catch(() => undefined);

  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, title: true, fileUrl: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const emailItems = order.items.map((i) => ({ title: byId.get(i.productId)?.title ?? i.title, fileUrl: byId.get(i.productId)?.fileUrl ?? null }));
  await sendCartDownloadEmail(order.email, emailItems);
  await sendSaleAlert({
    kind: "producto",
    title: emailItems.map((i) => i.title).join(" + "),
    buyer: order.email,
    provider: info.provider,
  });
  return "paid";
}

/** Marca como devuelto un pedido pagado (y todas sus compras). No hace nada si el pago no era de un carrito. */
export async function markCartOrderRefunded(by: { mercadoPagoPaymentId?: string; paypalOrderId?: string }): Promise<void> {
  const where = by.mercadoPagoPaymentId
    ? { mercadoPagoPaymentId: by.mercadoPagoPaymentId }
    : by.paypalOrderId
      ? { paypalOrderId: by.paypalOrderId }
      : null;
  if (!where) return;
  const order = await prisma.cartOrder.findFirst({ where });
  if (!order || order.status !== "paid") return;
  await prisma.cartOrder.update({ where: { id: order.id }, data: { status: "refunded" } });
  await prisma.purchase.updateMany({ where: { cartOrderId: order.id }, data: { status: "refunded" } });
}

/** Aviso de Mercado Pago sobre un pago de un carrito (la referencia es «cart:<pedido>»). El estado se consultó antes a Mercado Pago. */
export async function processCartPaymentFromMp(orderId: string, payment: { id: number | string; status: string }): Promise<void> {
  if (payment.status === "approved") {
    await fulfillCartOrder(orderId, { provider: "mercadopago", paymentRef: String(payment.id) });
    return;
  }
  if (payment.status === "refunded" || payment.status === "cancelled") {
    await markCartOrderRefunded({ mercadoPagoPaymentId: String(payment.id) });
  }
}
