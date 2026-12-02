import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function optOut(token: string) {
  if (!token || token.length > 100) return { ok: false as const, status: 400 };
  const row = await prisma.cartReminder.findUnique({ where: { optOutToken: token } });
  if (!row) return { ok: false as const, status: 404 };
  if (!row.optedOutAt) await prisma.cartReminder.update({ where: { id: row.id }, data: { optedOutAt: new Date() } });
  return { ok: true as const, status: 200 };
}

// Un GET nunca da de baja a nadie (los antivirus y Gmail abren los enlaces solos): lleva a la página de confirmación.
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  return NextResponse.redirect(new URL(`/recordatorio-baja?token=${encodeURIComponent(token)}`, req.url));
}

// La baja se hace con POST: desde el botón de la página o desde el botón «Cancelar suscripción» de Gmail/Outlook.
export async function POST(req: Request) {
  try {
    let token = new URL(req.url).searchParams.get("token") || "";
    if (!token) {
      const body = (await req.json().catch(() => null)) as { token?: unknown } | null;
      if (typeof body?.token === "string") token = body.token;
    }
    const result = await optOut(token);
    return NextResponse.json({ ok: result.ok }, { status: result.status });
  } catch (error) {
    console.error("Error dando de baja un recordatorio del carrito:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
