import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { normalizeReadingServiceInput } from "@/lib/reading-service-input";
import { ensureDefaultReadingServices } from "@/lib/reading-services";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ error: "No pudimos leer los datos." }, { status: 400 });
    const result = normalizeReadingServiceInput(body as Record<string, unknown>);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

    await ensureDefaultReadingServices();
    const clash = await prisma.readingService.findUnique({ where: { slug: result.data.slug } });
    if (clash) return NextResponse.json({ error: "Ya existe un servicio con ese identificador. Cambia el nombre o el identificador." }, { status: 409 });

    const last = await prisma.readingService.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
    const service = await prisma.readingService.create({
      data: { ...result.data, sortOrder: (last?.sortOrder ?? -1) + 1 },
    });
    return NextResponse.json({ service }, { status: 201 });
  } catch (error) {
    console.error("Error creando servicio de lecturas:", error);
    return NextResponse.json({ error: "No se pudo crear el servicio." }, { status: 500 });
  }
}
