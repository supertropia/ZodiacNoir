import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createPreference } from "@/lib/mercadopago";
import { getUsdArsQuote, usdToArs } from "@/lib/exchange-rate";
import { discountedArs, discountedUsd, getMemberDiscounts } from "@/lib/member-discount";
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

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // Si se reservó el uso de un código y el pago no llega a iniciarse, se devuelve (ver el catch de abajo).
  let redemptionId: string | null = null;
  try {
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

    // Descuento de miembro: solo si la persona inició sesión y tiene una membresía activa. Se calcula acá,
    // en el servidor, sobre el precio de lista; lo que llegue desde el navegador no se toma en cuenta.
    const session = await getServerSession(authOptions);
    const buyerEmail = session?.user?.email ?? null;
    const { storePct } = await getMemberDiscounts(buyerEmail);
    // Descuento de campaña (Black Friday, Navidad…) del producto, también calculado acá. Se suma al de miembro.
    const campaignPct = await getCampaignPctForProduct(product);

    // El precio se publica en dólares: Mercado Pago cobra en pesos y no convierte monedas, así que
    // la conversión (dólar blue + margen) se hace acá, en el servidor, justo antes de cobrar.
    // Los productos viejos que solo tienen precio en pesos siguen cobrándose con ese monto.
    let priceArs: number;
    if (product.priceUsd && product.priceUsd > 0) {
      const quote = await getUsdArsQuote();
      if (!quote) {
        return NextResponse.json(
          { error: "No pudimos obtener la cotización del dólar en este momento. Inténtalo de nuevo en unos minutos." },
          { status: 503 }
        );
      }

      // Código de descuento escrito por la persona: se comprueba y se reserva acá, en el servidor. Se suma a los demás.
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

      const totalPct = combineDiscountPct(combineDiscountPct(campaignPct, storePct), codePct);
      priceArs = usdToArs(discountedUsd(product.priceUsd, totalPct), quote.rate);
    } else if (product.priceArs) {
      // Los productos viejos con precio solo en pesos no admiten códigos de descuento.
      if (rawCode) return NextResponse.json({ error: CODE_INVALID_MESSAGE }, { status: 400 });
      priceArs = discountedArs(product.priceArs, storePct);
    } else {
      return NextResponse.json(
        { error: "Este producto no tiene precio configurado para Mercado Pago." },
        { status: 400 }
      );
    }

    const preference = await createPreference({
      productId: product.id,
      title: product.title,
      priceArs,
      buyerEmail,
      redemptionId,
    });

    return NextResponse.json({ url: preference.initPoint });
  } catch (error) {
    if (redemptionId) await releaseRedemption(redemptionId).catch(() => undefined);
    console.error("Error creando preferencia de Mercado Pago:", error);
    return NextResponse.json({ error: "No se pudo iniciar el pago." }, { status: 500 });
  }
}
