import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Da la dirección del PDF de muestra de un producto para abrirlo en el visor de la ficha («Ver cómo es por dentro»).
 * Es una muestra gratis, pero la dirección solo se entrega cuando alguien toca el botón: no queda escrita en la página.
 * Un diseño usa su propia muestra o, si no tiene, la de su colección (igual que el envío por correo).
 */
export async function GET(req: Request) {
  try {
    const slug = (new URL(req.url).searchParams.get("slug") || "").slice(0, 200);
    const product = slug ? await prisma.product.findFirst({ where: { slug, published: true } }) : null;
    if (!product) return NextResponse.json({ error: "No encontramos ese producto." }, { status: 404 });

    let url = product.sampleUrl;
    if (!url && product.parentId) {
      const parent = await prisma.product.findFirst({ where: { id: product.parentId, published: true } });
      url = parent?.sampleUrl ?? null;
    }
    if (!url) {
      return NextResponse.json({ error: "Este producto todavía no tiene páginas de muestra." }, { status: 404 });
    }

    return NextResponse.json({ url, title: product.title }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Error buscando la muestra para el visor:", error);
    return NextResponse.json({ error: "No se pudo abrir la muestra. Inténtalo de nuevo." }, { status: 500 });
  }
}
