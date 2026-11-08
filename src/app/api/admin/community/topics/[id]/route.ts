import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";

export const dynamic = "force-dynamic";

// Destacar (tema del mes) o quitar el destacado de un tema.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  if (!(await requireAdminSession())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  if (typeof body?.featured !== "boolean") return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  if (body.featured) await prisma.communityTopic.updateMany({ where: { featured: true }, data: { featured: false } });
  await prisma.communityTopic.update({ where: { id: params.id }, data: { featured: body.featured } });
  return NextResponse.json({ ok: true });
}

// Eliminar un tema: sus publicaciones se conservan, solo quedan sin tema.
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  if (!(await requireAdminSession())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  await prisma.communityTopic.deleteMany({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
