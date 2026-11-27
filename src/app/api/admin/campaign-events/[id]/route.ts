import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { onlyExistingCategories, parseEventPatch } from "@/lib/campaign-event";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

// Cambia un evento: armarlo o detenerlo (armed), sus fechas, su plantilla, sus textos o sus porcentajes propios.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  if (!ID_PATTERN.test(params.id)) return NextResponse.json({ error: "Evento no válido." }, { status: 400 });

  try {
    const parsed = parseEventPatch(await req.json().catch(() => null));
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { rules, ...fields } = parsed.data;

    const current = await prisma.campaignEvent.findUnique({ where: { id: params.id } });
    if (!current) return NextResponse.json({ error: "No se encontró el evento." }, { status: 404 });

    const startsAt = fields.startsAt ?? current.startsAt;
    const endsAt = fields.endsAt ?? current.endsAt;
    if (endsAt.getTime() <= startsAt.getTime()) {
      return NextResponse.json({ error: "La fecha de fin tiene que ser posterior a la de inicio." }, { status: 400 });
    }

    const cleanRulesList = rules ? await onlyExistingCategories(rules) : [];
    await prisma.$transaction(async (tx) => {
      await tx.campaignEvent.update({ where: { id: params.id }, data: fields });
      if (rules !== undefined) {
        await tx.campaignEventRule.deleteMany({ where: { eventId: params.id } });
        if (cleanRulesList.length > 0) {
          await tx.campaignEventRule.createMany({
            data: cleanRulesList.map((r) => ({ eventId: params.id, categoryId: r.categoryId, percent: r.percent })),
          });
        }
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error actualizando el evento de campaña:", error);
    return NextResponse.json({ error: "No se pudo guardar el cambio." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  if (!ID_PATTERN.test(params.id)) return NextResponse.json({ error: "Evento no válido." }, { status: 400 });

  try {
    await prisma.campaignEvent.deleteMany({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error borrando el evento de campaña:", error);
    return NextResponse.json({ error: "No se pudo borrar el evento." }, { status: 500 });
  }
}
