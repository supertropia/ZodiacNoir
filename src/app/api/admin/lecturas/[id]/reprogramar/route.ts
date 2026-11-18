import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Reprograma la fecha de entrega de un pedido (o quita la reprogramación). Deja registrados el motivo,
// la fecha original y la nueva, que aparecen en la constancia de entrega. No envía correos: al cliente
// se le avisa desde tu propio correo.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const body = await req.json().catch(() => ({}));
    const order = await prisma.readingOrder.findUnique({ where: { id: params.id } });
    if (!order) return NextResponse.json({ error: "Pedido no encontrado." }, { status: 404 });

    if (body?.clear === true) {
      await prisma.readingOrder.update({
        where: { id: order.id },
        data: {
          deliverBy: order.rescheduleOriginalBy ?? order.deliverBy,
          rescheduleReason: null,
          rescheduleOriginalBy: null,
          rescheduleNewBy: null,
          rescheduleNotifiedAt: null,
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (order.status !== "paid") {
      return NextResponse.json({ error: "Solo se puede reprogramar un pedido pagado que aún no se entregó." }, { status: 400 });
    }

    const date = typeof body?.newDate === "string" ? body.newDate : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Elige la nueva fecha de entrega." }, { status: 400 });
    }
    // Fin del día elegido, en hora de Argentina (UTC-3).
    const newBy = new Date(`${date}T23:59:00-03:00`);
    if (Number.isNaN(newBy.getTime())) {
      return NextResponse.json({ error: "La fecha no es válida." }, { status: 400 });
    }
    const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 300) : "";
    if (reason.length < 3) {
      return NextResponse.json({ error: "Indica el motivo de la reprogramación." }, { status: 400 });
    }
    const notified = body?.notified === true;

    await prisma.readingOrder.update({
      where: { id: order.id },
      data: {
        rescheduleReason: reason,
        // La fecha original se guarda solo la primera vez.
        rescheduleOriginalBy: order.rescheduleOriginalBy ?? order.deliverBy,
        rescheduleNewBy: newBy,
        rescheduleNotifiedAt: notified ? new Date() : null,
        deliverBy: newBy,
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error reprogramando una lectura:", error);
    return NextResponse.json({ error: "No se pudo guardar la reprogramación." }, { status: 500 });
  }
}
