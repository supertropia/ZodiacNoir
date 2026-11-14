import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { pauseBetweenContacts, syncContactToResend } from "@/lib/resend-contacts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Cuántos suscriptores se pasan en cada pedido. Resend permite 2 por segundo, así que 25 tardan unos 15 segundos.
const CHUNK = 25;

/**
 * Pasa los suscriptores del sitio a los Contactos de Resend, en tandas. El navegador va pidiendo cada tanda
 * (offset 0, 25, 50…) hasta terminar. Se puede repetir sin problema: los que ya están se actualizan.
 */
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({ error: "Falta configurar RESEND_API_KEY en Vercel." }, { status: 500 });
  }

  try {
    const body = (await req.json().catch(() => null)) as { offset?: unknown } | null;
    const offset = typeof body?.offset === "number" && body.offset >= 0 ? Math.floor(body.offset) : 0;

    const total = await prisma.subscriber.count();
    const chunk = await prisma.subscriber.findMany({
      orderBy: { createdAt: "asc" },
      skip: offset,
      take: CHUNK,
      select: { email: true, unsubscribedAt: true },
    });

    let ok = 0;
    let failed = 0;
    let firstError = "";
    for (const subscriber of chunk) {
      const result = await syncContactToResend(subscriber.email, Boolean(subscriber.unsubscribedAt));
      if (result.ok) {
        ok += 1;
      } else {
        failed += 1;
        if (!firstError) firstError = result.error;
      }
      await pauseBetweenContacts();
    }

    const nextOffset = offset + chunk.length;
    return NextResponse.json({ ok, failed, firstError, total, nextOffset, done: nextOffset >= total || chunk.length === 0 });
  } catch (error) {
    console.error("Error pasando suscriptores a Resend:", error);
    return NextResponse.json({ error: "No se pudo pasar la lista a Resend." }, { status: 500 });
  }
}
