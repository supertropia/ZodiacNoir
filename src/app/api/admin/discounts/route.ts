import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { parseDiscountInput } from "@/lib/campaign-discount";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Crea un descuento de campaña (por ejemplo «Black Friday», 30 %). Solo la administración puede hacerlo.
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const parsed = parseDiscountInput(await req.json().catch(() => null));
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const discount = await prisma.discount.create({ data: parsed.data });
    return NextResponse.json({ ok: true, id: discount.id }, { status: 201 });
  } catch (error) {
    console.error("Error creando el descuento:", error);
    return NextResponse.json({ error: "No se pudo crear el descuento." }, { status: 500 });
  }
}
