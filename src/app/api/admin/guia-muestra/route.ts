import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { getSign } from "@/data/signs";
import { isValidMuestraUrl, muestraKey } from "@/lib/guia-muestra";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Guarda la dirección del PDF de adelanto de un signo: { slug: "aries", url: "https://...public.blob.vercel-storage.com/..." }. Solo administración. */
export async function POST(request: Request) {
  if (!(await requireAdminSession())) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { slug?: unknown; url?: unknown } | null;
  const sign = typeof body?.slug === "string" ? getSign(body.slug) : undefined;
  if (!sign) return NextResponse.json({ error: "Signo inválido." }, { status: 400 });
  if (!isValidMuestraUrl(body?.url)) return NextResponse.json({ error: "La dirección del archivo no es válida." }, { status: 400 });

  const value = (body!.url as string).trim();
  await prisma.siteSetting.upsert({
    where: { key: muestraKey(sign.slug) },
    update: { value },
    create: { key: muestraKey(sign.slug), value },
  });
  return NextResponse.json({ ok: true });
}

/** Quita el adelanto de un signo: { slug: "aries" }. El archivo queda en el almacén, pero deja de ofrecerse. Solo administración. */
export async function DELETE(request: Request) {
  if (!(await requireAdminSession())) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { slug?: unknown } | null;
  const sign = typeof body?.slug === "string" ? getSign(body.slug) : undefined;
  if (!sign) return NextResponse.json({ error: "Signo inválido." }, { status: 400 });
  await prisma.siteSetting.deleteMany({ where: { key: muestraKey(sign.slug) } });
  return NextResponse.json({ ok: true });
}
