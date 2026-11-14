import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyResendWebhook } from "@/lib/resend-contacts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Recibe los avisos de Resend. Cuando alguien se da de baja (o vuelve a suscribirse) desde un
 * correo enviado por Resend, el contacto se actualiza allá y este aviso hace lo mismo en el sitio.
 * Solo se aceptan avisos firmados con RESEND_WEBHOOK_SECRET.
 */
export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Falta RESEND_WEBHOOK_SECRET." }, { status: 500 });

  const payload = await req.text();
  const valid = verifyResendWebhook(
    payload,
    {
      id: req.headers.get("svix-id"),
      timestamp: req.headers.get("svix-timestamp"),
      signature: req.headers.get("svix-signature"),
    },
    secret
  );
  if (!valid) return NextResponse.json({ error: "Firma no válida." }, { status: 400 });

  try {
    const event = JSON.parse(payload) as {
      type?: string;
      data?: { email?: string; unsubscribed?: boolean };
    };
    const email = event.data?.email?.trim();
    const isContactEvent = event.type === "contact.updated" || event.type === "contact.created";
    if (!isContactEvent || !email || typeof event.data?.unsubscribed !== "boolean") {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const subscriber = await prisma.subscriber.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });
    if (!subscriber) return NextResponse.json({ ok: true, ignored: true });

    if (event.data.unsubscribed && !subscriber.unsubscribedAt) {
      await prisma.subscriber.update({ where: { id: subscriber.id }, data: { unsubscribedAt: new Date() } });
    } else if (!event.data.unsubscribed && subscriber.unsubscribedAt) {
      await prisma.subscriber.update({ where: { id: subscriber.id }, data: { unsubscribedAt: null } });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error procesando el aviso de Resend:", error);
    return NextResponse.json({ error: "No se pudo procesar el aviso." }, { status: 500 });
  }
}
