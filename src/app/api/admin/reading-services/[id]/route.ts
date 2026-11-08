import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { normalizeReadingServiceInput } from "@/lib/reading-service-input";

export const dynamic = "force-dynamic";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ error: "No pudimos leer los datos." }, { status: 400 });
    const result = normalizeReadingServiceInput(body as Record<string, unknown>);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

    const current = await prisma.readingService.findUnique({ where: { id: params.id } });
    if (!current) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

    // Los pedidos ya hechos guardan el identificador: no se cambia para no perder el nombre en ellos.
    const orders = await prisma.readingOrder.count({ where: { service: current.slug } });
    const slug = orders > 0 ? current.slug : result.data.slug;
    if (slug !== current.slug) {
      const clash = await prisma.readingService.findUnique({ where: { slug } });
      if (clash) return NextResponse.json({ error: "Ya existe otro servicio con ese identificador." }, { status: 409 });
    }

    const service = await prisma.readingService.update({ where: { id: params.id }, data: { ...result.data, slug } });
    return NextResponse.json({ service });
  } catch (error) {
    console.error("Error guardando servicio de lecturas:", error);
    return NextResponse.json({ error: "No se pudo guardar el servicio." }, { status: 500 });
  }
}

/** Cambios rápidos desde la lista: mostrar / ocultar y subir / bajar de lugar. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const body = await req.json().catch(() => ({}));
    const current = await prisma.readingService.findUnique({ where: { id: params.id } });
    if (!current) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

    if (typeof body?.published === "boolean") {
      await prisma.readingService.update({ where: { id: params.id }, data: { published: body.published } });
      return NextResponse.json({ ok: true });
    }

    if (body?.move === "up" || body?.move === "down") {
      const all = await prisma.readingService.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true } });
      const index = all.findIndex((s) => s.id === params.id);
      const target = body.move === "up" ? index - 1 : index + 1;
      if (index < 0 || target < 0 || target >= all.length) return NextResponse.json({ ok: true });
      const reordered = all.map((s) => s.id);
      [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
      await prisma.$transaction(
        reordered.map((id, position) => prisma.readingService.update({ where: { id }, data: { sortOrder: position } }))
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "No se entendió el cambio." }, { status: 400 });
  } catch (error) {
    console.error("Error actualizando servicio de lecturas:", error);
    return NextResponse.json({ error: "No se pudo actualizar el servicio." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const current = await prisma.readingService.findUnique({ where: { id: params.id } });
    if (!current) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    const orders = await prisma.readingOrder.count({ where: { service: current.slug } });
    if (orders > 0) {
      return NextResponse.json(
        { error: `Este servicio tiene ${orders} ${orders === 1 ? "pedido" : "pedidos"}. En lugar de eliminarlo, ocúltalo.` },
        { status: 409 }
      );
    }
    await prisma.readingService.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error eliminando servicio de lecturas:", error);
    return NextResponse.json({ error: "No se pudo eliminar el servicio." }, { status: 500 });
  }
}
