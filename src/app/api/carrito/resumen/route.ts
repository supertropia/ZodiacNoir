import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canUseCart } from "@/lib/cart-access";
import { resolveCart } from "@/lib/cart";
import { cleanCartIds } from "@/lib/cart-shared";
import { isSameOrigin } from "@/lib/discount-codes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Resumen del carrito con los precios finales de cada producto. Solo sirve para MOSTRAR: el cobro vuelve a hacer
// la cuenta por su cuenta, y el porcentaje de un código que llegue desde el navegador no se usa para cobrar.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  const session = await getServerSession(authOptions);
  const email = session?.user?.email ?? null;
  if (!(await canUseCart(email))) return NextResponse.json({ error: "El carrito todavía no está disponible." }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const ids = cleanCartIds(body?.ids);
  const codePct = typeof body?.codePct === "number" ? body.codePct : 0;

  const { summary } = await resolveCart(ids, { email, codePct });
  return NextResponse.json({ summary });
}
