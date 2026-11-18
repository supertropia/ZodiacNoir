import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { loadServiceNames } from "@/lib/reading-services";
import { buildConstanciaPdf } from "@/lib/reading-constancia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Descarga la constancia de entrega (PDF) de un pedido, para adjuntarla al correo con la lectura.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const order = await prisma.readingOrder.findUnique({ where: { id: params.id } });
    if (!order) return NextResponse.json({ error: "Pedido no encontrado." }, { status: 404 });

    const names = await loadServiceNames();
    const pdf = await buildConstanciaPdf({
      order,
      serviceName: names.get(order.service) ?? order.service,
      sentAt: order.deliveredAt ?? new Date(),
    });

    const safeName = order.name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "cliente";

    const body = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer;
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Constancia-de-entrega-Zodiac-Noir-${safeName}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Error generando la constancia de entrega:", error);
    return NextResponse.json({ error: "No se pudo generar la constancia." }, { status: 500 });
  }
}
