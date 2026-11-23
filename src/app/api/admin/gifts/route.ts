import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { parseGiftInput } from "@/lib/gift-input";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const parsed = parseGiftInput(await req.json().catch(() => null));
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const taken = await prisma.gift.findUnique({ where: { slug: parsed.data.slug }, select: { id: true } });
    if (taken) return NextResponse.json({ error: "Ya existe un regalo con esa dirección. Cámbiala un poco." }, { status: 409 });

    const gift = await prisma.gift.create({ data: parsed.data });
    return NextResponse.json({ gift: { id: gift.id, slug: gift.slug } });
  } catch (error) {
    console.error("Error creando el regalo:", error);
    return NextResponse.json({ error: "No se pudo guardar el regalo." }, { status: 500 });
  }
}
