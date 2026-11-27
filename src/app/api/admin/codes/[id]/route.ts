import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { parseCodeInput } from "@/lib/discount-codes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

// Encender o apagar un código (PATCH {active}) o editar sus datos (PUT). El texto del código no se cambia:
// si hace falta otro, se crea uno nuevo.
export async function PATCH(req: Request, { params }: Ctx) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { active?: unknown } | null;
  if (!body || typeof body.active !== "boolean") return NextResponse.json({ error: "Falta indicar si el código está activo." }, { status: 400 });
  try {
    await prisma.discountCode.update({ where: { id: params.id }, data: { active: body.active } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "No se encontró el código." }, { status: 404 });
  }
}

export async function PUT(req: Request, { params }: Ctx) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  const parsed = parseCodeInput(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { code: _ignored, ...rest } = parsed.data;
  void _ignored;
  try {
    await prisma.discountCode.update({ where: { id: params.id }, data: rest });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "No se encontró el código." }, { status: 404 });
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  try {
    await prisma.discountCode.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "No se encontró el código." }, { status: 404 });
  }
}
