import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { setNextStepProductSlug } from "@/lib/next-step-product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Elige el producto por defecto del bloque «Siguiente paso»: { slug: "mi-producto" } o { slug: null } para volver a la Guía 2027. Solo administración. */
export async function POST(request: Request) {
  if (!(await requireAdminSession())) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { slug?: unknown } | null;
  const raw = body?.slug;
  if (raw === null || raw === "") {
    await setNextStepProductSlug(null);
    return NextResponse.json({ ok: true, slug: null });
  }
  if (typeof raw !== "string") return NextResponse.json({ error: "Producto inválido." }, { status: 400 });
  const product = await prisma.product.findFirst({ where: { slug: raw, published: true }, select: { slug: true } });
  if (!product) return NextResponse.json({ error: "Ese producto no existe o no está publicado." }, { status: 400 });
  await setNextStepProductSlug(product.slug);
  return NextResponse.json({ ok: true, slug: product.slug });
}
