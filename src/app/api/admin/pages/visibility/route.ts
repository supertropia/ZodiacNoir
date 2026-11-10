import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { getPageState, savePageVisibility } from "@/lib/page-visibility";
import { arLocalInputToDate, isPageKey, isPageMode } from "@/lib/page-visibility-shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_DAYS_AHEAD = 365 * 2;

// Cambia la visibilidad de una página: visible, oculta o programada. Solo la administración puede hacerlo.
// La hora de apertura llega como "AAAA-MM-DDTHH:mm" y se interpreta SIEMPRE como hora de Buenos Aires.
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const body = await req.json().catch(() => null);
    if (!body || !isPageKey(body.key)) {
      return NextResponse.json({ error: "No se reconoce la página." }, { status: 400 });
    }
    if (!isPageMode(body.mode)) {
      return NextResponse.json({ error: "Elige si la página queda visible, oculta o programada." }, { status: 400 });
    }

    let publishAt: Date | null = null;
    if (body.mode === "scheduled") {
      publishAt = arLocalInputToDate(body.publishAt);
      if (!publishAt) {
        return NextResponse.json({ error: "Elige la fecha y la hora de apertura." }, { status: 400 });
      }
      const now = Date.now();
      if (publishAt.getTime() <= now) {
        return NextResponse.json(
          { error: "La fecha y hora elegidas ya pasaron. Para abrirla ahora, elige «Visible»." },
          { status: 400 }
        );
      }
      if (publishAt.getTime() > now + MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000) {
        return NextResponse.json({ error: "La fecha está demasiado lejos (máximo 2 años hacia adelante)." }, { status: 400 });
      }
    }

    await savePageVisibility(body.key, body.mode, publishAt);
    const state = await getPageState(body.key);
    return NextResponse.json({
      ok: true,
      mode: state.mode,
      publishAt: state.publishAt ? state.publishAt.toISOString() : null,
      live: state.live,
    });
  } catch (error) {
    console.error("Error cambiando la visibilidad de una página:", error);
    return NextResponse.json({ error: "No se pudo guardar el cambio." }, { status: 500 });
  }
}
