import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { createUniqueCodeString, parseCodeInput } from "@/lib/discount-codes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Crea un código de descuento. Si se deja vacío el código, el sistema crea uno seguro al azar.
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const parsed = parseCodeInput(await req.json().catch(() => null));
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { code: typed, ...rest } = parsed.data;

    const code = typed ?? (await createUniqueCodeString());
    const taken = await prisma.discountCode.findUnique({ where: { code }, select: { id: true } });
    if (taken) return NextResponse.json({ error: "Ya existe un código igual. Elige otro o déjalo vacío para que se cree uno solo." }, { status: 409 });

    const created = await prisma.discountCode.create({ data: { code, ...rest } });
    return NextResponse.json({ ok: true, id: created.id, code: created.code }, { status: 201 });
  } catch (error) {
    console.error("Error creando el código de descuento:", error);
    return NextResponse.json({ error: "No se pudo crear el código." }, { status: 500 });
  }
}
