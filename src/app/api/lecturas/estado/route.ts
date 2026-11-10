import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Devuelve solo si un pedido ya está pagado. No revela ningún dato de la persona:
// lo usa el código QR para avisar en la pantalla de la computadora cuando el pago se acreditó.
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("pedido") ?? "";
  if (!id || id.length > 60) return NextResponse.json({ paid: false });
  try {
    const order = await prisma.readingOrder.findUnique({ where: { id }, select: { status: true } });
    return NextResponse.json({ paid: order?.status === "paid" || order?.status === "delivered" });
  } catch {
    return NextResponse.json({ paid: false });
  }
}
