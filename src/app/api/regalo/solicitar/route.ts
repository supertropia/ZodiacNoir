import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateEmail } from "@/lib/email-validation";
import { TURNSTILE_FAIL_MESSAGE, verifyTurnstile } from "@/lib/turnstile";
import { isResendConfigured, syncContactToResend } from "@/lib/resend-contacts";
import { EMAIL_ERROR_TEXT, SAMPLE_REPLY_TO, cleanPersonName, sampleFromAddress } from "@/lib/product-sample";
import { GIFT_SOURCE, buildGiftEmail } from "@/lib/gift";
import { classifyTraffic, sanitizeCampaign } from "@/lib/traffic-sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const DAY_MS = 24 * 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 10 * 60 * 1000; // el mismo regalo no se reenvía antes de 10 minutos
const MAX_GIFTS_PER_DAY = 8; // por correo

/**
 * Pedido de un regalo gratis desde /regalo/<slug>:
 *  1) deja el correo en la lista del newsletter (origen «regalo») y en Resend,
 *  2) registra el pedido con la red y la campaña del enlace con el que llegó la persona,
 *  3) envía el PDF por correo.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      email?: unknown; name?: unknown; slug?: unknown; website?: unknown; utmSource?: unknown; utmCampaign?: unknown; turnstileToken?: unknown;
    };

    // Campo trampa para robots: las personas no lo ven ni lo completan.
    if (typeof body.website === "string" && body.website.trim() !== "") {
      return NextResponse.json({ ok: true });
    }

    // Verificación «no soy un robot» (Cloudflare Turnstile): solo se exige si está activada en Vercel.
    if (!(await verifyTurnstile(req, body.turnstileToken))) {
      return NextResponse.json({ error: TURNSTILE_FAIL_MESSAGE }, { status: 403 });
    }

    const name = cleanPersonName(body.name);
    if (!name) return NextResponse.json({ error: "Escribe tu nombre usando solo letras (entre 2 y 60)." }, { status: 400 });

    const check = await validateEmail(body.email);
    if (!check.ok) return NextResponse.json({ error: EMAIL_ERROR_TEXT[check.reason] }, { status: 400 });
    const email = check.email;

    const slug = typeof body.slug === "string" ? body.slug.slice(0, 120) : "";
    const gift = slug ? await prisma.gift.findFirst({ where: { slug, published: true } }) : null;
    if (!gift) return NextResponse.json({ error: "No encontramos ese regalo." }, { status: 404 });

    // De dónde llegó la persona (según el enlace con seguimiento). Si no hay enlace con seguimiento queda «directo».
    const rawSource = typeof body.utmSource === "string" ? body.utmSource.slice(0, 60) : "";
    const source = classifyTraffic({ utmSource: rawSource, referrerHost: null });
    const campaign = sanitizeCampaign(body.utmCampaign);

    const now = new Date();
    const existing = await prisma.giftSignup.findUnique({ where: { giftId_email: { giftId: gift.id, email } } });
    if (existing?.sentAt && now.getTime() - existing.sentAt.getTime() < RESEND_COOLDOWN_MS) {
      return NextResponse.json({ ok: true, already: true });
    }
    const today = await prisma.giftSignup.count({
      where: { email, sentAt: { gte: new Date(now.getTime() - DAY_MS) } },
    });
    if (today >= MAX_GIFTS_PER_DAY) {
      return NextResponse.json({ error: "Ya enviamos varios regalos a este correo hoy. Inténtalo mañana." }, { status: 429 });
    }

    // Lista del newsletter. Si la persona ya estaba, se respeta su estado; si se había dado de baja, NO se la reactiva.
    let subscriber = await prisma.subscriber.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
    if (!subscriber) {
      subscriber = await prisma.subscriber.create({ data: { email, source: GIFT_SOURCE } });
      if (isResendConfigured()) {
        const synced = await syncContactToResend(email, false);
        if (!synced.ok) console.error("No se pudo copiar el contacto del regalo a Resend:", synced.error);
      }
    }

    // Registro del pedido (queda aunque el envío falle, para poder reenviarlo a mano). Se conserva la red y la
    // campaña de la primera vez; si la persona vuelve a pedirlo solo se suma el contador.
    const record = await prisma.giftSignup.upsert({
      where: { giftId_email: { giftId: gift.id, email } },
      update: { requestCount: { increment: 1 }, name },
      create: { giftId: gift.id, email, name, source, campaign },
    });

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json({ error: "No pudimos enviar el correo en este momento. Inténtalo más tarde." }, { status: 503 });
    }

    try {
      const mail = buildGiftEmail({ name, title: gift.title, fileUrl: gift.fileUrl, token: subscriber.unsubscribeToken });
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
      await prisma.giftSignup.update({ where: { id: record.id }, data: { sentAt: new Date() } });
    } catch (mailError) {
      console.error("Error enviando el regalo:", mailError);
      return NextResponse.json(
        { error: "Guardamos tu pedido, pero no pudimos enviar el correo ahora. Inténtalo de nuevo en unos minutos." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error en /api/regalo/solicitar:", error);
    return NextResponse.json({ error: "No pudimos procesar el pedido. Inténtalo de nuevo." }, { status: 500 });
  }
}
