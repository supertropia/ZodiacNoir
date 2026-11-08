import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { COMMENT_MAX, cleanText, getMemberViewer, looksLikeSpam, tooManyComments } from "@/lib/community";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const viewer = await getMemberViewer();
  if (!viewer) return NextResponse.json({ error: "La Comunidad es exclusiva para miembros." }, { status: 403 });

  const body = await req.json().catch(() => null);
  const text = cleanText(body?.body, COMMENT_MAX);
  if (text.length < 2) return NextResponse.json({ error: "Escribe tu comentario." }, { status: 400 });
  if (looksLikeSpam(text)) return NextResponse.json({ error: "Tu comentario tiene demasiados enlaces." }, { status: 400 });

  const post = typeof body?.postId === "string" ? await prisma.communityPost.findUnique({ where: { id: body.postId } }) : null;
  if (!post || post.hidden) return NextResponse.json({ error: "La publicación ya no existe." }, { status: 404 });

  let parentId: string | null = null;
  if (typeof body?.parentId === "string" && body.parentId) {
    const parent = await prisma.communityComment.findUnique({ where: { id: body.parentId } });
    if (!parent || parent.postId !== post.id || parent.hidden) {
      return NextResponse.json({ error: "El comentario al que respondes ya no existe." }, { status: 404 });
    }
    parentId = parent.parentId ?? parent.id;
  }

  if (await tooManyComments(viewer.id)) {
    return NextResponse.json({ error: "Estás comentando muy rápido. Espera unos minutos e inténtalo otra vez." }, { status: 429 });
  }

  await prisma.communityComment.create({ data: { postId: post.id, userId: viewer.id, parentId, body: text } });
  return NextResponse.json({ ok: true }, { status: 201 });
}
