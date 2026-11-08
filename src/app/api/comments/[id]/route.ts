import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/community";

export const dynamic = "force-dynamic";

// Borrar un comentario propio (la administración puede borrar cualquiera).
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Debes iniciar sesión." }, { status: 401 });
  const comment = await prisma.articleComment.findUnique({ where: { id: params.id } });
  if (!comment) return NextResponse.json({ ok: true });
  if (comment.userId !== viewer.id && !viewer.isAdmin) return NextResponse.json({ error: "No puedes borrar este comentario." }, { status: 403 });
  await prisma.articleComment.deleteMany({ where: { OR: [{ id: comment.id }, { parentId: comment.id }] } });
  return NextResponse.json({ ok: true });
}
