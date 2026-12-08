import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { getNovedades, getRecentSummaries, markSeenUpTo, refreshDailySummaries } from "@/lib/daily-summary";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Novedades para la ventanita del panel: lo que todavía no viste y los últimos días por si quieres repasarlos. Solo administración. */
export async function GET() {
  if (!(await requireAdminSession())) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  const [novedades, recent] = await Promise.all([getNovedades(), getRecentSummaries(3)]);
  return NextResponse.json({ ...novedades, recent });
}

/**
 * { action: "seen" } marca todo como visto.
 * { action: "refresh" } calcula ahora los días que falten (útil para probar sin esperar a las 0:00).
 * Solo administración.
 */
export async function POST(request: Request) {
  if (!(await requireAdminSession())) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { action?: unknown } | null;

  try {
    if (body?.action === "seen") {
      const { lastDay } = await getNovedades();
      if (lastDay) await markSeenUpTo(lastDay);
      return NextResponse.json({ ok: true });
    }
    if (body?.action === "refresh") {
      await refreshDailySummaries();
      const [novedades, recent] = await Promise.all([getNovedades(), getRecentSummaries(3)]);
      return NextResponse.json({ ...novedades, recent });
    }
    return NextResponse.json({ error: "Acción inválida." }, { status: 400 });
  } catch (error) {
    console.error("Error en el resumen diario del panel:", error);
    return NextResponse.json({ error: "No se pudo completar." }, { status: 500 });
  }
}
