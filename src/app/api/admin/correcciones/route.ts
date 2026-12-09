import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { runTextFixes } from "@/lib/text-fixes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Corrector de textos.
// - { apply: false }: solo muestra qué se cambiaría (no guarda nada).
// - { apply: true }: guarda las correcciones. Siempre vuelve a calcularlas en el servidor.
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const body = await req.json().catch(() => ({}));
    const apply = body?.apply === true;
    const changes = await runTextFixes(apply);
    return NextResponse.json({ applied: apply, count: changes.length, changes });
  } catch (error) {
    console.error("[correcciones]", error);
    return NextResponse.json({ error: "No se pudieron revisar los textos. Inténtalo de nuevo." }, { status: 500 });
  }
}
