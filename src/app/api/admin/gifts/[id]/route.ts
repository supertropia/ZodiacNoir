import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { parseGiftInput } from "@/lib/gift-input";

export const dynamic = "force-dynamic";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const current = await prisma.gift.findUnique({ where: { id: params.id }, select: { id: true } });
    if (!current) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

    const parsed = parseGiftInput(await req.json().catch(() => null));
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const taken = await prisma.gift.findFirst({ where: { slug: parsed.data.slug, NOT: { id: params.id } }, select: { id: true } });
    if (taken) return NextResponse.json({ error: "Ya existe otro regalo con esa dirección. Cámbiala un poco." }, { status: 409 });

    const gift = await prisma.gift.update({ where: { id: params.id }, data: parsed.data });
    return NextResponse.json({ gift: { id: gift.id, slug: gift.slug } });
  } catch (error) {
    console.error("Error guardando el regalo:", error);
    return NextResponse.json({ error: "No se pudo guardar el regalo." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    await prisma.gift.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error borrando el regalo:", error);
    return NextResponse.json({ error: "No se pudo borrar el regalo." }, { status: 500 });
  }
}
