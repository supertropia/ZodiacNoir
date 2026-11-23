import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { SAMPLE_REPLY_TO, sampleFromAddress } from "@/lib/product-sample";
import { buildGiftEmail } from "@/lib/gift";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * «Enviarme una prueba»: manda el correo del regalo a TU correo de administradora, para ver cómo llega y que el PDF abre.
 * No registra ningún pedido ni suma nada a las estadísticas ni a la lista del newsletter.
 */
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  const to = session?.user?.email;
  if (!session || !to) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const gift = await prisma.gift.findUnique({ where: { id: params.id } });
  if (!gift) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json(
      { error: "Falta la clave de envío de correos (RESEND_API_KEY) en las variables de entorno de Vercel. Sin ella no se puede enviar ningún correo." },
      { status: 503 }
    );
  }

  try {
    const subscriber = await prisma.subscriber.findFirst({ where: { email: { equals: to, mode: "insensitive" } }, select: { unsubscribeToken: true } });
    const mail = buildGiftEmail({ name: "prueba", title: gift.title, fileUrl: gift.fileUrl, token: subscriber?.unsubscribeToken ?? "prueba" });
    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: sampleFromAddress(),
      to,
      replyTo: SAMPLE_REPLY_TO,
      subject: `[PRUEBA] ${mail.subject}`,
      html: mail.html,
      text: mail.text,
      headers: mail.headers,
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, to });
  } catch (error) {
    console.error("Error enviando la prueba del regalo:", error);
    const detail = error instanceof Error ? error.message : "";
    return NextResponse.json({ error: `No se pudo enviar la prueba.${detail ? ` Resend dice: ${detail}` : ""}` }, { status: 502 });
  }
}
