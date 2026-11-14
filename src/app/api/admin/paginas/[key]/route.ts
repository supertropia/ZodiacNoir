import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { savePageSeo } from "@/lib/page-seo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Guarda el SEO de una página fija del sitio (portada, blog, un signo…). Solo la administración puede hacerlo.
export async function PUT(req: Request, { params }: { params: { key: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "No llegaron datos para guardar." }, { status: 400 });
    }
    const result = await savePageSeo(params.key, body);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error guardando el SEO de la página:", error);
    return NextResponse.json({ error: "No se pudo guardar el SEO de la página." }, { status: 500 });
  }
}
