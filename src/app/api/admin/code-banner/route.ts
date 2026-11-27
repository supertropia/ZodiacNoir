import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { saveArticleCodeBannerSetting } from "@/lib/article-code-banner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Guarda el banner del final de los artículos (código elegido, textos y si se muestra o no).
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  try {
    const result = await saveArticleCodeBannerSetting(await req.json().catch(() => null));
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error guardando el banner de códigos:", error);
    return NextResponse.json({ error: "No se pudo guardar el banner." }, { status: 500 });
  }
}
