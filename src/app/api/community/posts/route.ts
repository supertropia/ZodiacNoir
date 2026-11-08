import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  POST_BODY_MAX,
  POST_TITLE_MAX,
  cleanText,
  getMemberViewer,
  isOwnImageUrl,
  looksLikeSpam,
  tooManyPosts,
} from "@/lib/community";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const viewer = await getMemberViewer();
  if (!viewer) return NextResponse.json({ error: "La Comunidad es exclusiva para miembros." }, { status: 403 });

  const body = await req.json().catch(() => null);
  const title = cleanText(body?.title, POST_TITLE_MAX).replace(/\n/g, " ");
  const text = cleanText(body?.body, POST_BODY_MAX);
  if (title.length < 3) return NextResponse.json({ error: "Escribe un título para tu publicación." }, { status: 400 });
  if (text.length < 5) return NextResponse.json({ error: "Escribe el texto de tu publicación." }, { status: 400 });
  if (looksLikeSpam(title) || looksLikeSpam(text)) return NextResponse.json({ error: "Tu publicación tiene demasiados enlaces." }, { status: 400 });

  const imageUrl = typeof body?.imageUrl === "string" && body.imageUrl ? body.imageUrl : null;
  if (imageUrl && !isOwnImageUrl(imageUrl)) return NextResponse.json({ error: "La imagen no es válida. Súbela de nuevo." }, { status: 400 });

  let topicId: string | null = null;
  if (typeof body?.topicId === "string" && body.topicId) {
    const topic = await prisma.communityTopic.findUnique({ where: { id: body.topicId }, select: { id: true } });
    topicId = topic?.id ?? null;
  }

  if (await tooManyPosts(viewer.id)) {
    return NextResponse.json({ error: "Llegaste al máximo de publicaciones por día. Puedes seguir mañana." }, { status: 429 });
  }

  const post = await prisma.communityPost.create({ data: { userId: viewer.id, topicId, title, body: text, imageUrl } });
  return NextResponse.json({ id: post.id }, { status: 201 });
}
