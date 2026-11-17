import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { RECEPTION_MESSAGE_MAX } from "@/lib/reading-terms-shared";
import { resetReceptionMessage, saveReceptionMessage } from "@/lib/reading-terms";
import { sendReadingReceptionTest } from "@/lib/lecturas-email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Mensaje de recepción de las lecturas (el que va en el correo de «pago confirmado»).
// action: "save" guarda el texto, "reset" vuelve al texto original y "test" te envía un correo de prueba.
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  const body = await req.json().catch(() => null);
  const action = body?.action;

  try {
    if (action === "reset") {
      await resetReceptionMessage();
      return NextResponse.json({ ok: true });
    }

    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message) return NextResponse.json({ error: "Escribe el mensaje antes de continuar." }, { status: 400 });
    if (message.length > RECEPTION_MESSAGE_MAX) {
      return NextResponse.json({ error: `El mensaje puede tener hasta ${RECEPTION_MESSAGE_MAX} caracteres.` }, { status: 400 });
    }

    if (action === "test") {
      const to = session.user?.email;
      if (!to) return NextResponse.json({ error: "No se encontró tu correo de administración." }, { status: 400 });
      const sent = await sendReadingReceptionTest(to, message);
      if (!sent) {
        return NextResponse.json({ error: "No se pudo enviar la prueba. Revisa que Resend esté configurado en Vercel." }, { status: 502 });
      }
      return NextResponse.json({ ok: true, to });
    }

    if (action === "save") {
      await saveReceptionMessage(message);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
  } catch (error) {
    console.error("Error guardando el mensaje de recepción:", error);
    return NextResponse.json({ error: "No se pudo completar la acción. Inténtalo de nuevo." }, { status: 500 });
  }
}
