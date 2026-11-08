import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getMemberViewer } from "@/lib/community";

export const dynamic = "force-dynamic";

// Poner o sacar un corazón en una publicación o en un comentario.
export async function POST(req: Request) {
  const viewer = await getMemberViewer();
  if (!viewer) return NextResponse.json({ error: "La Comunidad es exclusiva para miembros." }, { status: 403 });

  const body = await req.json().catch(() => null);
  const postId = typeof body?.postId === "string" ? body.postId : null;
  const commentId = typeof body?.commentId === "string" ? body.commentId : null;
  if ((postId ? 1 : 0) + (commentId ? 1 : 0) !== 1) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });

  const where = postId ? { userId: viewer.id, postId } : { userId: viewer.id, commentId: commentId as string };
  const existing = await prisma.communityHeart.findFirst({ where });
  if (existing) {
    await prisma.communityHeart.delete({ where: { id: existing.id } });
  } else {
    if (postId && !(await prisma.communityPost.findUnique({ where: { id: postId }, select: { id: true } }))) {
      return NextResponse.json({ error: "No encontrado." }, { status: 404 });
    }
    if (commentId && !(await prisma.communityComment.findUnique({ where: { id: commentId }, select: { id: true } }))) {
      return NextResponse.json({ error: "No encontrado." }, { status: 404 });
    }
    await prisma.communityHeart.create({ data: where });
  }
  const count = await prisma.communityHeart.count({ where: postId ? { postId } : { commentId: commentId as string } });
  return NextResponse.json({ liked: !existing, count });
}
