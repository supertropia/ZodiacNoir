import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUsdArsQuote, usdToArs } from "@/lib/exchange-rate";
import { validateReadingRequest } from "@/lib/lecturas-validation";
import { createReadingPreference } from "@/lib/lecturas-mp";
import { getReadingsEnabled } from "@/lib/site-settings";
import { requireAdminSession } from "@/lib/require-admin";
import { createPaypalOrder, getSiteUrl, isPaypalConfigured, isPaypalSandboxConfigured } from "@/lib/paypal";
import { canUsePaypal } from "@/lib/paypal-access";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { discountedUsd, getMemberDiscounts } from "@/lib/member-discount";
import { combineDiscountPct } from "@/lib/discount-math";
import {
  CODE_INVALID_MESSAGE,
  CODE_RATE_LIMIT_MESSAGE,
  checkCode,
  isSameOrigin,
  releaseRedemption,
  reserveCodeUse,
} from "@/lib/discount-codes";
import { getReadingTerms } from "@/lib/reading-terms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Máximo de pedidos sin pagar por correo en una hora (frena abusos sin molestar a nadie real).
const MAX_PENDING_PER_HOUR = 5;

export async function POST(req: Request) {
  try {
    // Con las lecturas ocultas nadie puede pedirlas, salvo la administración (para probar el flujo).
    const isAdmin = Boolean(await requireAdminSession());
    if (!(await getReadingsEnabled()) && !isAdmin) {
      return NextResponse.json({ error: "Las lecturas todavía no están disponibles." }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "No pudimos leer tu pedido." }, { status: 400 });
    }

    // Campo oculto que una persona nunca completa: si viene con texto, es un programa automático.
    if (typeof body.website === "string" && body.website.trim() !== "") {
      return NextResponse.json({ error: "No pudimos procesar tu pedido." }, { status: 400 });
    }

    const result = await validateReadingRequest(body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    const data = result.data;
    const service = result.service;
    // Un servicio oculto solo se puede pedir desde la administración (para probarlo).
    if (!service.published && !isAdmin) {
      return NextResponse.json({ error: "Esta lectura todavía no está disponible." }, { status: 403 });
    }

    // Condiciones del servicio de lecturas: si hay un PDF publicado, la persona tiene que haberlas aceptado.
    // Se guarda la versión aceptada y el momento en el pedido.
    const terms = await getReadingTerms();
    if (terms && body.acceptReadingTerms !== true) {
      return NextResponse.json({ error: "Debes aceptar las condiciones del servicio de lecturas para continuar." }, { status: 400 });
    }
    // Firma electrónica: el nombre completo escrito por la persona (al menos nombre y apellido).
    const signedName = typeof body.signedName === "string" ? body.signedName.replace(/\s+/g, " ").trim() : "";
    if (terms && (signedName.length < 5 || signedName.length > 120 || !signedName.includes(" "))) {
      return NextResponse.json({ error: "Escribe tu nombre completo (nombre y apellido) como firma de conformidad." }, { status: 400 });
    }
    const forwarded = req.headers.get("x-forwarded-for") ?? "";
    const clientIp = (forwarded.split(",")[0] || req.headers.get("x-real-ip") || "").trim().slice(0, 64);
    const clientAgent = (req.headers.get("user-agent") ?? "").slice(0, 300);
    const termsData = terms
      ? {
          termsVersion: terms.version,
          termsAcceptedAt: new Date(),
          termsSignedName: signedName,
          termsAcceptedIp: clientIp || null,
          termsAcceptedAgent: clientAgent || null,
        }
      : {};

    // Descuento de miembro: solo con la sesión iniciada y una membresía activa. Se calcula acá, en el
    // servidor, sobre el precio de lista; lo que llegue desde el navegador no se toma en cuenta.
    const viewer = await getServerSession(authOptions);
    const { readingsPct } = await getMemberDiscounts(viewer?.user?.email ?? null);
    // Modo prueba: solo la administración puede pedirlo. El precio pasa a USD 1 y el pedido queda marcado.
    const isTest = isAdmin && body.test === true;
    const TEST_PRICE_USD = 1;

    // Código de descuento escrito por la persona (se suma al de miembro). Se comprueba acá, en el servidor; el uso
    // se reserva recién cuando el pedido ya existe. Los pedidos de prueba no usan códigos.
    const rawCode = typeof body.discountCode === "string" ? body.discountCode.trim() : "";
    let codeCheck: { codeId: string; email: string | null; pct: number } | null = null;
    if (rawCode && !isTest) {
      if (!isSameOrigin(req)) return NextResponse.json({ error: CODE_INVALID_MESSAGE }, { status: 400 });
      // Para las lecturas, la persona se identifica con el correo del formulario: ahí se le entrega el informe.
      const check = await checkCode(req, rawCode, data.email, null);
      if (!check.ok) {
        return NextResponse.json({ error: check.limited ? CODE_RATE_LIMIT_MESSAGE : CODE_INVALID_MESSAGE }, { status: check.limited ? 429 : 400 });
      }
      codeCheck = { codeId: check.codeId, email: check.email, pct: check.pct };
    }
    const finalUsd = isTest
      ? TEST_PRICE_USD
      : discountedUsd(service.priceUsd, combineDiscountPct(readingsPct, codeCheck?.pct ?? 0));

    // Reserva el uso del código para este pedido. Si ya no hay lugar (alguien se llevó el último uso), el pedido se cancela.
    let redemptionId: string | null = null;
    const reserveForOrder = async (orderId: string): Promise<boolean> => {
      if (!codeCheck) return true;
      const reserved = await reserveCodeUse({ codeId: codeCheck.codeId, email: codeCheck.email, kind: "reading", refId: orderId });
      if (!reserved.ok) {
        await prisma.readingOrder.update({ where: { id: orderId }, data: { status: "cancelled" } });
        return false;
      }
      redemptionId = reserved.redemptionId;
      return true;
    };
    const releaseCode = async () => {
      if (redemptionId) await releaseRedemption(redemptionId).catch(() => undefined);
    };

    const recentPending = await prisma.readingOrder.count({
      where: {
        email: data.email,
        status: "pending",
        createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
      },
    });
    if (recentPending >= MAX_PENDING_PER_HOUR) {
      return NextResponse.json(
        { error: "Ya iniciaste varios pedidos hace un momento. Espera un rato o escríbenos desde Contacto." },
        { status: 429 }
      );
    }

    // Pago con PayPal: se cobra directamente en dólares, sin conversión.
    if (body.provider === "paypal") {
      if (!(await canUsePaypal())) {
        return NextResponse.json({ error: "El pago con PayPal todavía no está disponible." }, { status: 403 });
      }
      // Pedido de prueba + credenciales sandbox cargadas: se prueba en el PayPal de juguete (sin dinero real).
      const useSandbox = isTest && isPaypalSandboxConfigured();
      if (!useSandbox && !isPaypalConfigured()) {
        return NextResponse.json(
          { error: "Falta configurar las credenciales de PayPal en Vercel (PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET)." },
          { status: 503 }
        );
      }

      const paypalOrder = await prisma.readingOrder.create({
        data: {
          service: data.service,
          status: "pending",
          provider: "paypal",
          email: data.email,
          name: data.name,
          birthDate: data.birthDate,
          birthTime: data.birthTime,
          birthTimeMode: data.birthTimeMode,
          birthPlace: data.birthPlace,
          focus: data.focus,
          about: data.about,
          solarYear: data.solarYear,
          solarPlace: data.solarPlace,
          partnerName: data.partnerName,
          partnerBirthDate: data.partnerBirthDate,
          partnerBirthTime: data.partnerBirthTime,
          partnerBirthTimeMode: data.partnerBirthTimeMode,
          partnerBirthPlace: data.partnerBirthPlace,
          priceUsd: finalUsd,
          exchangeRate: 0,
          priceArs: 0,
          isTest,
          ...termsData,
        },
      });
      if (!(await reserveForOrder(paypalOrder.id))) {
        return NextResponse.json({ error: CODE_INVALID_MESSAGE }, { status: 400 });
      }

      try {
        const siteUrl = getSiteUrl();
        const created = await createPaypalOrder({
          amountUsd: finalUsd,
          description: `${isTest ? "[PRUEBA] " : ""}${service.name} — Zodiac Noir`,
          customId: `reading:${paypalOrder.id}`,
          returnUrl: `${siteUrl}/api/paypal/return?kind=reading&ref=${encodeURIComponent(paypalOrder.id)}`,
          cancelUrl: `${siteUrl}/lecturas?pago=error`,
          sandbox: useSandbox,
        });
        return NextResponse.json({ url: created.approveUrl });
      } catch (error) {
        console.error("No se pudo iniciar el cobro de la lectura con PayPal:", error);
        await releaseCode();
        await prisma.readingOrder.update({ where: { id: paypalOrder.id }, data: { status: "cancelled" } });
        return NextResponse.json({ error: "No se pudo iniciar el pago con PayPal. Inténtalo de nuevo en unos minutos." }, { status: 502 });
      }
    }

    // Mercado Pago cobra en pesos y no convierte: fijamos acá la cotización y el monto en ARS.
    const quote = await getUsdArsQuote();
    if (!quote) {
      return NextResponse.json(
        { error: "No pudimos obtener la cotización del dólar en este momento. Inténtalo de nuevo en unos minutos." },
        { status: 503 }
      );
    }
    const priceArs = usdToArs(finalUsd, quote.rate);

    const order = await prisma.readingOrder.create({
      data: {
        service: data.service,
        status: "pending",
        email: data.email,
        name: data.name,
        birthDate: data.birthDate,
        birthTime: data.birthTime,
        birthTimeMode: data.birthTimeMode,
        birthPlace: data.birthPlace,
        focus: data.focus,
        about: data.about,
        solarYear: data.solarYear,
        solarPlace: data.solarPlace,
        partnerName: data.partnerName,
        partnerBirthDate: data.partnerBirthDate,
        partnerBirthTime: data.partnerBirthTime,
        partnerBirthTimeMode: data.partnerBirthTimeMode,
        partnerBirthPlace: data.partnerBirthPlace,
        priceUsd: finalUsd,
        exchangeRate: quote.rate,
        priceArs,
        isTest,
        ...termsData,
      },
    });
    if (!(await reserveForOrder(order.id))) {
      return NextResponse.json({ error: CODE_INVALID_MESSAGE }, { status: 400 });
    }

    try {
      const preference = await createReadingPreference({
        orderId: order.id,
        title: `${isTest ? "[PRUEBA] " : ""}${service.name} — Zodiac Noir`,
        priceArs,
        payerEmail: data.email,
      });
      return NextResponse.json({ url: preference.initPoint, priceArs, rate: quote.rate, orderId: order.id });
    } catch (error) {
      console.error("No se pudo iniciar el cobro de la lectura:", error);
      await releaseCode();
      await prisma.readingOrder.update({ where: { id: order.id }, data: { status: "cancelled" } });
      return NextResponse.json({ error: "No se pudo iniciar el pago. Inténtalo de nuevo en unos minutos." }, { status: 502 });
    }
  } catch (error) {
    console.error("Error en /api/lecturas/checkout:", error);
    return NextResponse.json({ error: "No se pudo procesar tu pedido." }, { status: 500 });
  }
}
