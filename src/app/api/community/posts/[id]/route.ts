import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/community";

export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Debes iniciar sesión." }, { status: 401 });
  const post = await prisma.communityPost.findUnique({ where: { id: params.id } });
  if (!post) return NextResponse.json({ ok: true });
  if (post.userId !== viewer.id && !viewer.isAdmin) return NextResponse.json({ error: "No puedes borrar esta publicación." }, { status: 403 });
  await prisma.communityPost.delete({ where: { id: post.id } });
  return NextResponse.json({ ok: true });
}
