import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { clearReadingTerms, saveReadingTerms } from "@/lib/reading-terms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Publica (o reemplaza) el PDF de condiciones de las lecturas. El archivo ya se subió a Vercel Blob
// desde el navegador; acá solo se guarda su dirección y el número de versión sube solo.
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  const body = await req.json().catch(() => null);
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 200) : "";

  let parsed: URL | null = null;
  try {
    parsed = new URL(url);
  } catch {
    parsed = null;
  }
  if (!parsed || parsed.protocol !== "https:" || !parsed.hostname.endsWith("blob.vercel-storage.com")) {
    return NextResponse.json({ error: "La dirección del PDF no es válida. Súbelo de nuevo." }, { status: 400 });
  }

  try {
    const terms = await saveReadingTerms(url, name || "condiciones-lecturas.pdf");
    return NextResponse.json({ ok: true, terms });
  } catch (error) {
    console.error("No se pudieron guardar las condiciones de lecturas:", error);
    return NextResponse.json({ error: "No se pudo guardar el PDF. Inténtalo de nuevo." }, { status: 500 });
  }
}

// Quita las condiciones publicadas: la casilla desaparece del formulario y la página pública queda vacía.
export async function DELETE() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  try {
    await clearReadingTerms();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("No se pudieron quitar las condiciones de lecturas:", error);
    return NextResponse.json({ error: "No se pudo quitar el PDF. Inténtalo de nuevo." }, { status: 500 });
  }
}
