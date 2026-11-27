import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Asigna descuentos a productos. Dos formas de uso:
//  1) { productId, discountId }: pone (o quita, con discountId = null) el descuento de UN producto.
//  2) { discountId, productIds: [...] }: deja ese descuento aplicado exactamente a esos productos
//     (los que lo tenían y ya no están en la lista, lo pierden).
// Solo la administración puede hacerlo. El precio del producto nunca se modifica: el descuento se calcula al vender.
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ error: "No llegaron los datos." }, { status: 400 });

    const discountId = typeof body.discountId === "string" && body.discountId ? body.discountId : null;
    if (discountId) {
      const exists = await prisma.discount.findUnique({ where: { id: discountId }, select: { id: true } });
      if (!exists) return NextResponse.json({ error: "Ese descuento ya no existe." }, { status: 404 });
    }

    // Forma 1: un solo producto.
    if (typeof body.productId === "string" && body.productId) {
      const updated = await prisma.product.updateMany({ where: { id: body.productId }, data: { discountId } });
      if (updated.count === 0) return NextResponse.json({ error: "Ese producto ya no existe." }, { status: 404 });
      return NextResponse.json({ ok: true });
    }

    // Forma 2: la lista completa de productos de un descuento.
    if (discountId && Array.isArray(body.productIds)) {
      const ids = body.productIds.filter((id: unknown): id is string => typeof id === "string" && id.length > 0);
      await prisma.$transaction([
        prisma.product.updateMany({ where: { discountId, id: { notIn: ids } }, data: { discountId: null } }),
        prisma.product.updateMany({ where: { id: { in: ids } }, data: { discountId } }),
      ]);
      return NextResponse.json({ ok: true, count: ids.length });
    }

    return NextResponse.json({ error: "Faltan datos para asignar el descuento." }, { status: 400 });
  } catch (error) {
    console.error("Error asignando el descuento:", error);
    return NextResponse.json({ error: "No se pudo asignar el descuento." }, { status: 500 });
  }
}
