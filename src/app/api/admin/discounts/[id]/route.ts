import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { parseDiscountInput } from "@/lib/campaign-discount";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Cambia el nombre, el porcentaje o las fechas de un descuento. Los productos que lo usan toman el cambio al instante.
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const parsed = parseDiscountInput(await req.json().catch(() => null));
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const current = await prisma.discount.findUnique({ where: { id: params.id }, select: { id: true } });
    if (!current) return NextResponse.json({ error: "Ese descuento ya no existe." }, { status: 404 });
    await prisma.discount.update({ where: { id: params.id }, data: parsed.data });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error actualizando el descuento:", error);
    return NextResponse.json({ error: "No se pudo guardar el descuento." }, { status: 500 });
  }
}

// Enciende o apaga un descuento sin tocar el resto de sus datos.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.active !== "boolean") {
      return NextResponse.json({ error: "Falta indicar si el descuento debe estar activo." }, { status: 400 });
    }
    const current = await prisma.discount.findUnique({ where: { id: params.id }, select: { id: true } });
    if (!current) return NextResponse.json({ error: "Ese descuento ya no existe." }, { status: 404 });
    await prisma.discount.update({ where: { id: params.id }, data: { active: body.active } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error cambiando el estado del descuento:", error);
    return NextResponse.json({ error: "No se pudo guardar el cambio." }, { status: 500 });
  }
}

// Borra el descuento. Los productos que lo tenían vuelven a su precio de lista.
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    await prisma.discount.deleteMany({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error borrando el descuento:", error);
    return NextResponse.json({ error: "No se pudo borrar el descuento." }, { status: 500 });
  }
}
