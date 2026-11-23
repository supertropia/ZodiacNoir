import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildFollowUpEmail, SAMPLE_REPLY_TO, sampleFromAddress } from "@/lib/product-sample";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Se ejecuta sola cada hora (ver vercel.json). Envía el correo «¿Qué te pareció la muestra?» a quien pidió una
// muestra hace 2 días o más. Reglas:
//  - solo se envía entre las 9 y las 20 h de Buenos Aires;
//  - no se envía a quien se dio de baja del newsletter ni a quien ya compró ese producto;
//  - cada correo se envía una sola vez (se "reserva" antes de enviar y se libera si el envío falla);
//  - si la tarea estuvo caída y el seguimiento quedó más de 7 días atrasado, se descarta.
const MAX_PER_RUN = 40;
const STALE_MS = 7 * 24 * 60 * 60 * 1000;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function buenosAiresHour(date: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", hour12: false }).format(date)) % 24;
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
  if (!process.env.RESEND_API_KEY) return NextResponse.json({ ok: true, skipped: "sin RESEND_API_KEY" });

  const now = new Date();
  const hour = buenosAiresHour(now);
  if (hour < 9 || hour > 20) return NextResponse.json({ ok: true, skipped: "fuera de horario" });

  try {
    const due = await prisma.sampleRequest.findMany({
      where: { followUpDueAt: { lte: now }, followUpSentAt: null, followUpSkipped: null, sampleSentAt: { not: null } },
      orderBy: { followUpDueAt: "asc" },
      take: MAX_PER_RUN,
    });

    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    let sent = 0;
    let skipped = 0;

    for (const item of due) {
      const skip = async (reason: string) => {
        await prisma.sampleRequest.updateMany({
          where: { id: item.id, followUpSentAt: null, followUpSkipped: null },
          data: { followUpSkipped: reason },
        });
        skipped += 1;
      };

      if (now.getTime() - item.followUpDueAt.getTime() > STALE_MS) {
        await skip("vencido");
        continue;
      }
      const subscriber = await prisma.subscriber.findFirst({ where: { email: { equals: item.email, mode: "insensitive" } } });
      if (!subscriber || subscriber.unsubscribedAt) {
        await skip("baja");
        continue;
      }
      const bought = await prisma.purchase.findFirst({
        where: { email: { equals: item.email, mode: "insensitive" }, productId: item.productId, status: "paid" },
        select: { id: true },
      });
      if (bought) {
        await skip("compro");
        continue;
      }

      // Se reserva el envío para que dos ejecuciones no manden el mismo correo.
      const claim = await prisma.sampleRequest.updateMany({
        where: { id: item.id, followUpSentAt: null, followUpSkipped: null },
        data: { followUpSentAt: now },
      });
      if (claim.count !== 1) continue;

      try {
        const mail = buildFollowUpEmail({ name: item.name, productTitle: item.productTitle, productSlug: item.productSlug, token: subscriber.unsubscribeToken });
        const { error } = await resend.emails.send({
          from: sampleFromAddress(),
          to: item.email,
          replyTo: SAMPLE_REPLY_TO,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          headers: mail.headers,
        });
        if (error) throw new Error(error.message);
        sent += 1;
      } catch (err) {
        console.error("Error enviando el seguimiento de la muestra:", err);
        await prisma.sampleRequest.updateMany({ where: { id: item.id, followUpSentAt: now }, data: { followUpSentAt: null } });
      }
      await sleep(600); // Resend permite 2 envíos por segundo
    }

    return NextResponse.json({ ok: true, checked: due.length, sent, skipped });
  } catch (error) {
    console.error("Error en la tarea de seguimiento de muestras:", error);
    return NextResponse.json({ error: "Error en la tarea." }, { status: 500 });
  }
}
