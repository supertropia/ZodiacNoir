import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { saveStoreThemeSetting } from "@/lib/store-theme-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Elige la plantilla de temporada de la tienda (o la quita con themeId vacío), con fechas opcionales de inicio y fin.
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const body = await req.json().catch(() => null);
    const result = await saveStoreThemeSetting(body);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error guardando la plantilla de la tienda:", error);
    return NextResponse.json({ error: "No se pudo guardar la plantilla." }, { status: 500 });
  }
}
