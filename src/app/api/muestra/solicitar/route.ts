import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateEmail } from "@/lib/email-validation";
import { TURNSTILE_FAIL_MESSAGE, verifyTurnstile } from "@/lib/turnstile";
import { getSign } from "@/data/signs";
import { classifyTraffic, sanitizeCampaign } from "@/lib/traffic-sources";
import { guiaMuestraUrl } from "@/lib/guia-muestra";
import { resolveSample } from "@/lib/sample-source";
import { isResendConfigured, syncContactToResend } from "@/lib/resend-contacts";
import {
  buildSampleEmail,
  cleanPersonName,
  EMAIL_ERROR_TEXT,
  FOLLOW_UP_DAYS,
  SAMPLE_REPLY_TO,
  SAMPLE_SOURCE,
  sampleFromAddress,
} from "@/lib/product-sample";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const DAY_MS = 24 * 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 10 * 60 * 1000; // la misma muestra no se reenvía antes de 10 minutos
const MAX_PRODUCTS_PER_DAY = 5; // por correo

/**
 * Pedido de muestra gratis desde la ficha de un producto:
 *  1) deja el correo en la lista del newsletter (origen «muestra-producto») y en Resend,
 *  2) registra el pedido con el producto que lo captó,
 *  3) envía el PDF de muestra por correo,
 *  4) deja programado el correo de seguimiento para 2 días después (lo envía la tarea /api/cron/sample-followup).
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      email?: unknown;
      name?: unknown;
      slug?: unknown;
      sign?: unknown;
      website?: unknown;
      turnstileToken?: unknown;
      utm?: unknown;
      ref?: unknown;
      campaign?: unknown;
    };

    // Campo trampa para robots: las personas no lo ven ni lo completan.
    if (typeof body.website === "string" && body.website.trim() !== "") {
      return NextResponse.json({ ok: true });
    }

    // Verificación «no soy un robot» (Cloudflare Turnstile): solo se exige si está activada en Vercel.
    if (!(await verifyTurnstile(req, body.turnstileToken))) {
      return NextResponse.json({ error: TURNSTILE_FAIL_MESSAGE }, { status: 403 });
    }

    // Nombre: con él se saluda a la persona en los correos. Solo se aceptan letras, espacios, apóstrofes, guiones y puntos.
    const name = cleanPersonName(body.name);
    if (!name) {
      return NextResponse.json({ error: "Escribe tu nombre usando solo letras (entre 2 y 60)." }, { status: 400 });
    }

    const check = await validateEmail(body.email);
    if (!check.ok) return NextResponse.json({ error: EMAIL_ERROR_TEXT[check.reason] }, { status: 400 });
    const email = check.email;

    const slug = typeof body.slug === "string" ? body.slug.slice(0, 200) : "";
    let product = slug ? await prisma.product.findFirst({ where: { slug, published: true } }) : null;
    // Los formularios de la portada y de los artículos no conocen el producto: piden el adelanto de un signo (sin slug)
    // y aquí se busca la Guía Astrológica 2027 publicada.
    if (!product && !slug && typeof body.sign === "string" && body.sign.trim()) {
      const candidates = await prisma.product.findMany({ where: { published: true, title: { contains: "2027" } } });
      product = candidates.find((candidate) => /gu[ií]a/i.test(candidate.title)) ?? null;
    }
    if (!product) return NextResponse.json({ error: "No encontramos ese producto." }, { status: 404 });

    // Un diseño usa su propia muestra o, si no tiene, la de su colección o la de otro diseño de la misma colección.
    const source = await resolveSample(product);
    let sampleUrl = source.url;
    const landingSlug = source.landingSlug;
    let landingTitle = source.landingTitle;
    // Guía Astrológica 2027: el adelanto es el de cada signo (se carga en Admin › Adelantos de la guía).
    const isGuia = /gu[ií]a/i.test(product.title) && /2027/.test(product.title);
    if (isGuia) {
      const sign = typeof body.sign === "string" ? getSign(body.sign.slice(0, 60)) : undefined;
      if (sign) {
        const adelanto = await guiaMuestraUrl(sign.slug);
        if (!adelanto) {
          return NextResponse.json({ error: "El adelanto de ese signo todavía no está disponible." }, { status: 404 });
        }
        sampleUrl = adelanto;
        landingTitle = `${landingTitle} (${sign.name})`;
      } else if (!sampleUrl) {
        return NextResponse.json({ error: "Elige tu signo para recibir tu adelanto." }, { status: 400 });
      }
    }
    if (!sampleUrl) {
      return NextResponse.json({ error: "La muestra de este producto todavía no está disponible." }, { status: 404 });
    }

    // Freno básico contra abusos: pocas muestras por día por correo y sin reenvíos seguidos de la misma.
    const now = new Date();
    const existingRequest = await prisma.sampleRequest.findUnique({ where: { email_productId: { email, productId: product.id } } });
    if (
      existingRequest?.sampleSentAt &&
      existingRequest.productTitle === landingTitle &&
      now.getTime() - existingRequest.sampleSentAt.getTime() < RESEND_COOLDOWN_MS
    ) {
      return NextResponse.json({ ok: true, already: true });
    }
    const today = await prisma.sampleRequest.count({
      where: { email, sampleSentAt: { gte: new Date(now.getTime() - DAY_MS) } },
    });
    if (today >= MAX_PRODUCTS_PER_DAY) {
      return NextResponse.json({ error: "Ya enviamos varias muestras a este correo hoy. Inténtalo mañana." }, { status: 429 });
    }

    // Lista del newsletter. Si la persona ya estaba, se respeta su estado; si se había dado de baja, NO se la reactiva.
    let subscriber = await prisma.subscriber.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
    if (!subscriber) {
      subscriber = await prisma.subscriber.create({ data: { email, source: SAMPLE_SOURCE } });
      if (isResendConfigured()) {
        const synced = await syncContactToResend(email, false);
        if (!synced.ok) console.error("No se pudo copiar el contacto de la muestra a Resend:", synced.error);
      }
    }

    // De dónde llegó la persona (el utm del enlace o el sitio de origen). Se guarda solo la primera vez.
    const origin = classifyTraffic({
      utmSource: typeof body.utm === "string" ? body.utm.slice(0, 40) : "",
      referrerHost: typeof body.ref === "string" ? body.ref.slice(0, 120) : "",
    });
    const originCampaign = sanitizeCampaign(body.campaign);

    // Registro del pedido (queda aunque el envío falle, para poder reenviarla a mano).
    const record = await prisma.sampleRequest.upsert({
      where: { email_productId: { email, productId: product.id } },
      update: {
        requestCount: { increment: 1 },
        name,
        productTitle: landingTitle,
        productSlug: landingSlug,
        ...(existingRequest && !existingRequest.source ? { source: origin, campaign: originCampaign } : {}),
      },
      create: {
        source: origin,
        campaign: originCampaign,
        email,
        name,
        productId: product.id,
        productTitle: landingTitle,
        productSlug: landingSlug,
        followUpDueAt: new Date(now.getTime() + FOLLOW_UP_DAYS * DAY_MS),
      },
    });

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json({ error: "No pudimos enviar el correo en este momento. Inténtalo más tarde." }, { status: 503 });
    }

    try {
      const mail = buildSampleEmail({
        name,
        productTitle: landingTitle,
        productSlug: landingSlug,
        sampleUrl,
        token: subscriber.unsubscribeToken,
      });
      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      const { error } = await resend.emails.send({
        from: sampleFromAddress(),
        to: email,
        replyTo: SAMPLE_REPLY_TO,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: mail.headers,
      });
      if (error) throw new Error(error.message);
      await prisma.sampleRequest.update({ where: { id: record.id }, data: { sampleSentAt: new Date() } });
    } catch (mailError) {
      console.error("Error enviando la muestra gratis:", mailError);
      return NextResponse.json(
        { error: "Guardamos tu pedido, pero no pudimos enviar el correo ahora. Inténtalo de nuevo en unos minutos." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error en /api/muestra/solicitar:", error);
    return NextResponse.json({ error: "No pudimos procesar el pedido. Inténtalo de nuevo." }, { status: 500 });
  }
}
