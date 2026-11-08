import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { COMMENT_MAX, cleanText, getViewer, looksLikeSpam, tooManyComments } from "@/lib/community";
import { isArticleLive } from "@/lib/publication";

export const dynamic = "force-dynamic";

// Comentar un artículo del blog: hay que haber iniciado sesión.
export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Debes iniciar sesión para dejar tus comentarios." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const text = cleanText(body?.body, COMMENT_MAX);
  if (text.length < 2) return NextResponse.json({ error: "Escribe tu comentario." }, { status: 400 });
  if (looksLikeSpam(text)) return NextResponse.json({ error: "Tu comentario tiene demasiados enlaces." }, { status: 400 });
  if (typeof body?.articleSlug !== "string") return NextResponse.json({ error: "Artículo no encontrado." }, { status: 404 });

  const article = await prisma.article.findUnique({ where: { slug: body.articleSlug } });
  if (!article || !isArticleLive(article)) return NextResponse.json({ error: "Artículo no encontrado." }, { status: 404 });

  let parentId: string | null = null;
  if (typeof body?.parentId === "string" && body.parentId) {
    const parent = await prisma.articleComment.findUnique({ where: { id: body.parentId } });
    if (!parent || parent.articleId !== article.id || parent.hidden) {
      return NextResponse.json({ error: "El comentario al que respondes ya no existe." }, { status: 404 });
    }
    // Un solo nivel de respuestas: si respondes a una respuesta, queda dentro del comentario principal.
    parentId = parent.parentId ?? parent.id;
  }

  if (await tooManyComments(viewer.id)) {
    return NextResponse.json({ error: "Estás comentando muy rápido. Espera unos minutos e inténtalo otra vez." }, { status: 429 });
  }

  await prisma.articleComment.create({ data: { articleId: article.id, userId: viewer.id, parentId, body: text } });
  return NextResponse.json({ ok: true }, { status: 201 });
}
