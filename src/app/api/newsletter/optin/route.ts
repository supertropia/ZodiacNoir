import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { subscribeVerifiedEmail } from "@/lib/newsletter-optin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Suma al boletín a la persona que ya ingresó y marcó «Quiero recibir el boletín».
// La marca llega de dos maneras: la guardó el servidor al crear la cuenta con correo (User.newsletterOptIn), o la
// manda este navegador (ingreso con Google). Solo con sesión iniciada: nunca se suscribe un correo sin comprobarlo.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) return NextResponse.json({ ok: false }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { optin?: unknown; source?: unknown };
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, newsletterOptIn: true } });
  const wants = body.optin === true || Boolean(user?.newsletterOptIn);
  if (!wants) return NextResponse.json({ ok: true, subscribed: false });

  const source = body.source === "carrito" ? "carrito" : "ingreso";
  const done = await subscribeVerifiedEmail(email, source);
  if (done && user?.newsletterOptIn) {
    await prisma.user.update({ where: { id: user.id }, data: { newsletterOptIn: false } }).catch(() => undefined);
  }
  return NextResponse.json({ ok: true, subscribed: done });
}
