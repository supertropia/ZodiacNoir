import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { PDFDocument } from "pdf-lib";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { autoSamplePages, describePages } from "@/lib/sample-pages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_SAMPLE_PAGES = 60;
const MAX_SOURCE_BYTES = 80 * 1024 * 1024;

/** Convierte «1-8, 12, 15-16» en una lista de páginas (empezando en 1). Devuelve null si el texto no es válido. */
function parsePages(text: string, total: number): number[] | null {
  const pages = new Set<number>();
  for (const part of text.split(",")) {
    const piece = part.trim();
    if (!piece) continue;
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(piece);
    if (!match) return null;
    const from = Number(match[1]);
    const to = match[2] ? Number(match[2]) : from;
    if (from < 1 || to < from || to > total) return null;
    for (let n = from; n <= to; n += 1) pages.add(n);
  }
  return pages.size > 0 ? Array.from(pages).sort((a, b) => a - b) : null;
}

/**
 * Arma el PDF de muestra a partir del PDF completo del producto, copiando solo las páginas elegidas
 * (por ejemplo «1-8»), lo guarda en Vercel Blob y lo deja asignado como muestra del producto.
 * Con { auto: true } las páginas las elige el sistema (ver lib/sample-pages.ts): portada, 2 siguientes y el resto repartidas.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const body = (await req.json().catch(() => ({}))) as { pages?: unknown; auto?: unknown };
    const pagesText = typeof body.pages === "string" ? body.pages : "";
    const auto = body.auto === true;

    const product = await prisma.product.findUnique({ where: { id: params.id } });
    if (!product) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    if (!product.fileUrl) {
      return NextResponse.json({ error: "Este producto todavía no tiene el PDF completo cargado. Súbelo y guarda primero." }, { status: 400 });
    }

    const res = await fetch(product.fileUrl);
    if (!res.ok) return NextResponse.json({ error: "No se pudo leer el PDF completo del producto." }, { status: 502 });
    const source = Buffer.from(await res.arrayBuffer());
    if (source.length > MAX_SOURCE_BYTES) {
      return NextResponse.json({ error: "El PDF completo es demasiado pesado para recortarlo desde aquí. Sube la muestra ya armada." }, { status: 400 });
    }

    const original = await PDFDocument.load(source, { ignoreEncryption: true });
    const total = original.getPageCount();
    const pages = auto ? autoSamplePages(total) : parsePages(pagesText, total);
    if (!pages || pages.length === 0) {
      return NextResponse.json({ error: `Escribe las páginas así: 1-8 o 1-5, 10 (el PDF tiene ${total} páginas).` }, { status: 400 });
    }
    if (pages.length > MAX_SAMPLE_PAGES) {
      return NextResponse.json({ error: `Una muestra de más de ${MAX_SAMPLE_PAGES} páginas regala demasiado. Elige menos páginas.` }, { status: 400 });
    }

    const sample = await PDFDocument.create();
    const copied = await sample.copyPages(original, pages.map((n) => n - 1));
    copied.forEach((page) => sample.addPage(page));
    sample.setTitle(`Muestra gratis · ${product.title}`);
    const bytes = await sample.save();

    const blob = await put(`zodiac-noir/muestra-${product.slug}.pdf`, Buffer.from(bytes), {
      access: "public",
      contentType: "application/pdf",
      addRandomSuffix: true,
    });

    await prisma.product.update({ where: { id: product.id }, data: { sampleUrl: blob.url } });
    return NextResponse.json({ ok: true, url: blob.url, pages: pages.length, total, which: describePages(pages) });
  } catch (error) {
    console.error("Error generando la muestra del producto:", error);
    return NextResponse.json({ error: "No se pudo armar la muestra. Revisa que el PDF completo no tenga contraseña." }, { status: 500 });
  }
}
