import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";

export const dynamic = "force-dynamic";

// Moderación: ocultar, mostrar o eliminar publicaciones y comentarios.
export async function POST(req: Request) {
  if (!(await requireAdminSession())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const body = await req.json().catch(() => null);
  const type = body?.type;
  const id = typeof body?.id === "string" ? body.id : "";
  const action = body?.action;
  if (!id || !["post", "comment", "article-comment"].includes(type) || !["hide", "show", "delete"].includes(action)) {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  if (type === "post") {
    if (action === "delete") await prisma.communityPost.deleteMany({ where: { id } });
    else await prisma.communityPost.updateMany({ where: { id }, data: { hidden: action === "hide" } });
  } else if (type === "comment") {
    if (action === "delete") await prisma.communityComment.deleteMany({ where: { OR: [{ id }, { parentId: id }] } });
    else await prisma.communityComment.updateMany({ where: { id }, data: { hidden: action === "hide" } });
  } else {
    if (action === "delete") await prisma.articleComment.deleteMany({ where: { OR: [{ id }, { parentId: id }] } });
    else await prisma.articleComment.updateMany({ where: { id }, data: { hidden: action === "hide" } });
  }
  return NextResponse.json({ ok: true });
}
