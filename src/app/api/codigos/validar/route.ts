import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyTurnstile } from "@/lib/turnstile";
import { CODE_INVALID_MESSAGE, CODE_RATE_LIMIT_MESSAGE, checkCode, isSameOrigin } from "@/lib/discount-codes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Comprueba un código de descuento que la persona escribió, sin gastarlo: responde si es válido y cuánto descuenta.
// El precio final NO se calcula acá ni en el navegador: se calcula en el servidor cuando se inicia el pago.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: CODE_INVALID_MESSAGE }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: CODE_INVALID_MESSAGE }, { status: 400 });
  }

  // Verificación «no soy un robot» (Cloudflare Turnstile): solo se exige si está activada en Vercel.
  if (!(await verifyTurnstile(req, body.turnstileToken))) {
    return NextResponse.json({ ok: false, error: "No pudimos comprobar que eres una persona. Recarga la página e inténtalo de nuevo." }, { status: 403 });
  }

  // Los códigos valen para los PDF de la tienda (con precio en dólares) y para las lecturas.
  const kind = body.kind;
  if (kind === "product") {
    const id = typeof body.refId === "string" ? body.refId : "";
    const product = id ? await prisma.product.findUnique({ where: { id }, select: { published: true, priceUsd: true } }) : null;
    if (!product || !product.published || !product.priceUsd || product.priceUsd <= 0) {
      return NextResponse.json({ ok: false, error: CODE_INVALID_MESSAGE }, { status: 400 });
    }
  } else if (kind !== "reading") {
    return NextResponse.json({ ok: false, error: CODE_INVALID_MESSAGE }, { status: 400 });
  }

  const session = await getServerSession(authOptions);
  const result = await checkCode(req, body.code, body.email, session?.user?.email ?? null);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.limited ? CODE_RATE_LIMIT_MESSAGE : CODE_INVALID_MESSAGE },
      { status: result.limited ? 429 : 200 }
    );
  }
  return NextResponse.json({ ok: true, code: result.code, pct: result.pct });
}
