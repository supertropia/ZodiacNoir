import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { getOrCreateShortLink } from "@/lib/short-links";

export const dynamic = "force-dynamic";

/** Crea (o recupera) el link corto de una página con una red y una campaña. Solo la administración puede usarlo. */
export async function POST(req: Request) {
  if (!(await requireAdminSession())) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
  try {
    const body = (await req.json().catch(() => null)) as { path?: unknown; source?: unknown; campaign?: unknown } | null;
    if (!body) return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });

    const code = await getOrCreateShortLink({ path: body.path, source: body.source, campaign: body.campaign });
    if (!code) return NextResponse.json({ error: "No se pudo crear el link corto." }, { status: 400 });
    return NextResponse.json({ code });
  } catch (error) {
    console.error("Error creando link corto:", error);
    return NextResponse.json({ error: "No se pudo crear el link corto." }, { status: 500 });
  }
}
