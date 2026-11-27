import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createPaypalOrder, getSiteUrl, isPaypalConfigured } from "@/lib/paypal";
import { canUsePaypal } from "@/lib/paypal-access";
import { discountedUsd, getMemberDiscounts } from "@/lib/member-discount";
import { combineDiscountPct } from "@/lib/discount-math";
import { getCampaignPctForProduct } from "@/lib/campaign-discount";
import {
  CODE_INVALID_MESSAGE,
  CODE_RATE_LIMIT_MESSAGE,
  checkCode,
  isSameOrigin,
  releaseRedemption,
  reserveCodeUse,
} from "@/lib/discount-codes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Inicia el pago de un PDF de la tienda con PayPal (en dólares).
export async function POST(req: Request) {
  // Si se reservó el uso de un código y el pago no llega a iniciarse, se devuelve (ver el catch de abajo).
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

    const body = await req.json().catch(() => ({}));
    const productId = body?.productId;
    if (!productId || typeof productId !== "string") {
      return NextResponse.json({ error: "Falta productId." }, { status: 400 });
    }
    const rawCode = typeof body?.code === "string" ? body.code.trim() : "";

    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product || !product.published) {
      return NextResponse.json({ error: "Producto no encontrado." }, { status: 404 });
    }
    if (!product.priceUsd || product.priceUsd <= 0) {
      return NextResponse.json({ error: "Este producto no tiene precio en dólares configurado." }, { status: 400 });
    }

    // Descuento de campaña del producto (Black Friday, Navidad…) más el de miembro (solo con la sesión iniciada y
    // una membresía activa) y, si la persona escribió uno, el código de descuento. El porcentaje total queda anotado
    // en el pedido de PayPal ("product:<id>:d<porcentaje>[:r<uso del código>]") para verificar el monto cuando
    // la persona vuelva a pagar.
    const session = await getServerSession(authOptions);
    const buyerEmail = session?.user?.email ?? null;
    const { storePct } = await getMemberDiscounts(buyerEmail);

    let codePct = 0;
    if (rawCode) {
      if (!isSameOrigin(req)) return NextResponse.json({ error: CODE_INVALID_MESSAGE }, { status: 400 });
      const check = await checkCode(req, rawCode, body?.email, buyerEmail);
      if (!check.ok) {
        return NextResponse.json({ error: check.limited ? CODE_RATE_LIMIT_MESSAGE : CODE_INVALID_MESSAGE }, { status: check.limited ? 429 : 400 });
      }
      const reserved = await reserveCodeUse({ codeId: check.codeId, email: check.email, kind: "product", refId: product.id });
      if (!reserved.ok) return NextResponse.json({ error: CODE_INVALID_MESSAGE }, { status: 400 });
      codePct = reserved.pct;
      redemptionId = reserved.redemptionId;
    }

    const totalPct = combineDiscountPct(combineDiscountPct(await getCampaignPctForProduct(product), storePct), codePct);
    const customId = `product:${product.id}${totalPct > 0 ? `:d${totalPct}` : ""}${redemptionId ? `:r${redemptionId}` : ""}`;

    const siteUrl = getSiteUrl();
    const order = await createPaypalOrder({
      amountUsd: discountedUsd(product.priceUsd, totalPct),
      description: `${product.title} — Zodiac Noir`,
      customId,
      returnUrl: `${siteUrl}/api/paypal/return?kind=product&ref=${encodeURIComponent(product.id)}`,
      cancelUrl: `${siteUrl}/tienda?compra=error`,
    });

    return NextResponse.json({ url: order.approveUrl });
  } catch (error) {
    if (redemptionId) await releaseRedemption(redemptionId).catch(() => undefined);
    console.error("Error creando la orden de PayPal:", error);
    return NextResponse.json({ error: "No se pudo iniciar el pago con PayPal." }, { status: 502 });
  }
}
