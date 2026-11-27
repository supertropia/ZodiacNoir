import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { saveStoreBannerContent, setStoreBannerEnabled } from "@/lib/store-banner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Guarda la imagen, el texto alternativo y el enlace del banner de la tienda. Solo la administración puede hacerlo.
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const body = await req.json().catch(() => null);
    const result = await saveStoreBannerContent(body);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error guardando el banner de la tienda:", error);
    return NextResponse.json({ error: "No se pudo guardar el banner." }, { status: 500 });
  }
}

// Muestra u oculta el banner sin tocar su contenido.
export async function PATCH(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.enabled !== "boolean") {
      return NextResponse.json({ error: "Falta indicar si el banner debe estar visible." }, { status: 400 });
    }
    const result = await setStoreBannerEnabled(body.enabled);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true, enabled: body.enabled });
  } catch (error) {
    console.error("Error cambiando la visibilidad del banner:", error);
    return NextResponse.json({ error: "No se pudo guardar el cambio." }, { status: 500 });
  }
}
