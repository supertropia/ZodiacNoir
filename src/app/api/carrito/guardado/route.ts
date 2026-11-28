import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canUseCart } from "@/lib/cart-access";
import { cleanCartIds } from "@/lib/cart-shared";
import { isSameOrigin } from "@/lib/discount-codes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// El carrito guardado en la cuenta de quien inició sesión: así lo encuentra cuando vuelve, desde cualquier dispositivo.
// No tiene vencimiento. Solo guarda qué productos hay (los precios se calculan al mostrar y al pagar).

export async function GET() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email ?? null;
  if (!email || !(await canUseCart(email))) return NextResponse.json({ ids: [] });

  const rows = await prisma.cartItem.findMany({ where: { email }, orderBy: { addedAt: "asc" }, select: { productId: true } });
  return NextResponse.json({ ids: cleanCartIds(rows.map((r) => r.productId)) });
}

export async function PUT(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  const session = await getServerSession(authOptions);
  const email = session?.user?.email ?? null;
  if (!email) return NextResponse.json({ error: "Inicia sesión para guardar tu carrito." }, { status: 401 });
  if (!(await canUseCart(email))) return NextResponse.json({ error: "El carrito todavía no está disponible." }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const ids = cleanCartIds(body?.ids);

  // Solo se guardan productos que existen (así nadie llena la base con IDs inventados).
  const existing = ids.length
    ? await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true } })
    : [];
  const valid = new Set(existing.map((p) => p.id));
  const keep = ids.filter((id) => valid.has(id));

  await prisma.$transaction([
    prisma.cartItem.deleteMany({ where: { email, ...(keep.length ? { productId: { notIn: keep } } : {}) } }),
    ...keep.map((productId) =>
      prisma.cartItem.upsert({
        where: { email_productId: { email, productId } },
        update: {},
        create: { email, productId },
      })
    ),
  ]);

  return NextResponse.json({ ok: true, ids: keep });
}
