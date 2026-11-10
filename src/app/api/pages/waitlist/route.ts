import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanText, looksLikeSpam } from "@/lib/community";
import { sendWaitlistAlert } from "@/lib/page-alerts";
import { PAGE_LABELS, isPageKey } from "@/lib/page-visibility-shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@<>"';,()]+@[^\s@<>"';,()]+\.[^\s@<>"';,()]{2,}$/;
const MESSAGE_MAX = 1000;
// Freno general contra el envío masivo de formularios: máximo de registros nuevos por página en 10 minutos.
const MAX_PER_10_MIN = 40;

// Pantalla "Próximamente": una persona deja su correo (y, si quiere, un mensaje) para reservar o consultar.
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const pageKey: unknown = body?.pageKey;
    if (!body || !isPageKey(pageKey)) {
      return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
    }

    // Campo oculto que solo completan los robots: se responde "ok" sin guardar nada.
    if (typeof body.website === "string" && body.website.trim() !== "") {
      return NextResponse.json({ ok: true });
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Escribe un correo válido." }, { status: 400 });
    }

    const message = cleanText(body.message, MESSAGE_MAX) || null;
    if (message && looksLikeSpam(message)) {
      return NextResponse.json({ error: "El mensaje tiene demasiados enlaces." }, { status: 400 });
    }

    const recent = await prisma.pageWaitlist.count({
      where: { pageKey, createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) } },
    });
    if (recent >= MAX_PER_10_MIN) {
      return NextResponse.json({ error: "Hay muchos envíos en este momento. Inténtalo de nuevo en unos minutos." }, { status: 429 });
    }

    await prisma.pageWaitlist.upsert({
      where: { pageKey_email: { pageKey, email } },
      update: message ? { message } : {},
      create: { pageKey, email, message },
    });

    await sendWaitlistAlert({ pageLabel: PAGE_LABELS[pageKey], email, message });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error en la lista de espera:", error);
    return NextResponse.json({ error: "No pudimos guardar tu correo. Inténtalo de nuevo." }, { status: 500 });
  }
}
