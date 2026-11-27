import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { upcomingPresetEvents } from "@/lib/campaign-calendar";
import { cleanRules, onlyExistingCategories, parseNewEvent, saveDefaultRules } from "@/lib/campaign-event";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST { action: "seed" }   → carga el calendario de 2026 y 2027 (no repite ni pisa los eventos que ya existen).
// POST { action: "create", name, themeId, startsAt, endsAt } → crea un evento propio.
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") return NextResponse.json({ error: "No llegaron los datos." }, { status: 400 });

    if (body.action === "seed") {
      const presets = upcomingPresetEvents([2026, 2027]);
      const result = await prisma.campaignEvent.createMany({
        data: presets.map((p) => ({ key: p.key, name: p.name, themeId: p.themeId, startsAt: p.startsAt, endsAt: p.endsAt })),
        skipDuplicates: true,
      });
      return NextResponse.json({ ok: true, created: result.count });
    }

    if (body.action === "create") {
      const parsed = parseNewEvent(body);
      if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
      const created = await prisma.campaignEvent.create({
        data: { key: `propio-${randomUUID()}`, ...parsed.data },
        select: { id: true },
      });
      return NextResponse.json({ ok: true, id: created.id });
    }

    return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
  } catch (error) {
    console.error("Error en el calendario de campañas:", error);
    return NextResponse.json({ error: "No se pudo completar la acción." }, { status: 500 });
  }
}

// PUT { rules: [{ categoryId, percent }] } → guarda los porcentajes generales (los usan todos los eventos sin porcentajes propios).
export async function PUT(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const rules = cleanRules(body?.rules);
    if (!rules) return NextResponse.json({ error: "Los porcentajes tienen que ser números enteros entre 1 y 90." }, { status: 400 });
    await saveDefaultRules(await onlyExistingCategories(rules));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error guardando los porcentajes generales:", error);
    return NextResponse.json({ error: "No se pudieron guardar los porcentajes." }, { status: 500 });
  }
}
