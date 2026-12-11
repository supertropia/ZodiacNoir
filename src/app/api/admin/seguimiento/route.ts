import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { REPLY_KEY_PREFIX } from "@/lib/seguimiento";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Marca (o desmarca) que una persona respondió a un correo de seguimiento, con una nota opcional.
 * Las respuestas llegan a tu bandeja de correo, no al sitio: por eso esto lo marcas tú a mano desde el panel.
 * Solo la administración puede usarlo.
 */
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const body = (await req.json().catch(() => null)) as { email?: unknown; replied?: unknown; note?: unknown } | null;
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase().slice(0, 200) : "";
    if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Correo inválido." }, { status: 400 });
    const replied = body?.replied === true;
    const note = typeof body?.note === "string" ? body.note.trim().slice(0, 300) : "";

    const key = `${REPLY_KEY_PREFIX}${email}`;
    if (!replied && !note) {
      await prisma.siteSetting.deleteMany({ where: { key } });
      return NextResponse.json({ ok: true, replied: false, note: "" });
    }
    const value = JSON.stringify({ replied, note, at: new Date().toISOString() });
    await prisma.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
    return NextResponse.json({ ok: true, replied, note });
  } catch (error) {
    console.error("Error guardando el seguimiento:", error);
    return NextResponse.json({ error: "No se pudo guardar." }, { status: 500 });
  }
}
