import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildNewsletterHtml,
  oneClickUnsubscribeUrl,
  textToEmailHtml,
  textToPlain,
  unsubscribeUrl,
} from "@/lib/newsletter";
import { isResendConfigured, syncContactToResend } from "@/lib/resend-contacts";
import { classifyTraffic } from "@/lib/traffic-sources";
import { guiaMuestraUrl } from "@/lib/guia-muestra";
import { getSign } from "@/data/signs";
import { buildWelcomeEmail, cleanSubscriberName } from "@/lib/welcome-email";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Averigua de dónde viene la suscripción. Primero mira la fuente de la visita que envía el formulario
 * (el utm_source del link con el que entró la persona, o el sitio de origen: YouTube, Instagram, newsletter…);
 * si no hay, usa la página desde la que se envió el formulario (cabecera Referer).
 */
function detectSource(req: Request, body: { utm?: unknown; ref?: unknown }): string {
  const utmBody = typeof body.utm === "string" ? body.utm.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30) : "";
  if (utmBody) return utmBody;
  const refBody = typeof body.ref === "string" ? body.ref.slice(0, 120) : "";
  if (refBody) {
    const key = classifyTraffic({ referrerHost: refBody });
    if (key !== "directo" && key !== "otros") return key;
  }

  const referer = req.headers.get("referer");
  if (!referer) return "web-otra";
  try {
    const url = new URL(referer);
    const utm = (url.searchParams.get("utm_source") || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30);
    if (utm) return utm;
    if (url.pathname === "/") return "web-portada";
    if (url.pathname.startsWith("/blog/")) return "web-articulo";
    if (url.pathname.startsWith("/newsletter")) return "web-newsletter";
    return "web-otra";
  } catch {
    return "web-otra";
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, name: rawName } = body as { email?: unknown; name?: unknown };
    const name = cleanSubscriberName(rawName);

    if (typeof email !== "string" || !EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Ingresa un email válido." }, { status: 400 });
    }

    const existing = await prisma.subscriber.findUnique({ where: { email } });
    const wasActive = Boolean(existing && !existing.unsubscribedAt);

    // Si alguien que se había dado de baja vuelve a suscribirse, se reactiva (unsubscribedAt vuelve a vacío).
    const subscriber = await prisma.subscriber.upsert({
      where: { email },
      update: { unsubscribedAt: null, ...(name ? { name } : {}) },
      create: { email, name, source: detectSource(req, body) },
    });

    // El contacto también queda en Resend (para los envíos desde su panel). Si falla, la suscripción igual se guarda.
    if (isResendConfigured()) {
      const synced = await syncContactToResend(email, false);
      if (!synced.ok) console.error("No se pudo copiar el suscriptor a Resend:", synced.error);
    }

    // Regalo de bienvenida: el adelanto (primeras páginas) del signo elegido (solo si ese adelanto ya está cargado en Admin › Adelantos de la guía).
    const sign = typeof body.sign === "string" ? getSign(body.sign) : undefined;
    const sampleUrl = sign ? await guiaMuestraUrl(sign.slug) : null;
    const giftText =
      sign && sampleUrl
        ? `Aquí tienes el adelanto de ${sign.name} de la Guía Astrológica 2027, como te prometí:\n\n${sampleUrl}\n\nEs una muestra de las primeras páginas. Si te gusta, la guía completa tiene 311 páginas con el año explicado signo por signo y mes a mes: https://zodiacnoirweb.com/tienda`
        : null;

    // Correo de bienvenida para suscripciones nuevas o reactivadas (con el adelanto adentro si lo pidió) y, para quien
    // ya estaba suscrito y pide el adelanto, un correo corto solo con el regalo (requiere RESEND_API_KEY).
    if (process.env.RESEND_API_KEY && (!wasActive || giftText)) {
      try {
        const token = subscriber.unsubscribeToken;
        let subject: string;
        let html: string;
        let text: string;
        if (!wasActive) {
          const welcome = buildWelcomeEmail({
            name: subscriber.name,
            token,
            gift: sign && sampleUrl ? { signName: sign.name, url: sampleUrl } : null,
          });
          subject = welcome.subject;
          html = welcome.html;
          text = welcome.text;
        } else {
          const giftOnly = giftText ?? "";
          subject = `Tu adelanto de ${sign?.name ?? ""} · Guía Astrológica 2027`;
          html = buildNewsletterHtml(textToEmailHtml(giftOnly), token);
          text = textToPlain(giftOnly, token);
        }
        const { Resend } = await import("resend");
        const resend = new Resend(process.env.RESEND_API_KEY);
        await resend.emails.send({
          from: process.env.NEWSLETTER_FROM || "Zodiac Noir <onboarding@resend.dev>",
          to: email,
          subject,
          html,
          text,
          headers: {
            "List-Unsubscribe": `<${oneClickUnsubscribeUrl(subscriber.unsubscribeToken)}>, <${unsubscribeUrl(subscriber.unsubscribeToken)}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        });
      } catch (mailError) {
        console.error("Error enviando email de bienvenida:", mailError);
        // No bloqueamos la suscripción si falla el envío del email.
      }
    }

    return NextResponse.json({ ok: true, gift: Boolean(giftText), subscriber: { email: subscriber.email } });
  } catch (error) {
    console.error("Error en /api/newsletter/subscribe:", error);
    return NextResponse.json({ error: "No pude procesar tu suscripción. Inténtalo de nuevo." }, { status: 500 });
  }
}
