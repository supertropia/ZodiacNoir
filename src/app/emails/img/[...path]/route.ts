import { NextResponse } from "next/server";
import { NEWSLETTER_BLOB_PREFIX, isSafePart } from "@/lib/newsletter-images";

// Dirección pública de las imágenes y los PDF de los newsletters:
//   https://zodiacnoirweb.com/emails/img/<carpeta>/<archivo>
// Las imágenes se guardan en Vercel Blob; aquí se leen y se entregan bajo el dominio del sitio,
// para que en los correos siempre aparezca zodiacnoirweb.com. Vercel las guarda en su caché,
// así que casi todas las aperturas del correo no llegan ni a ejecutar este código.

export const dynamic = "force-dynamic";

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  pdf: "application/pdf",
};

function notFound() {
  return new NextResponse("Imagen no encontrada", { status: 404 });
}

export async function GET(_req: Request, { params }: { params: { path: string[] } }) {
  const parts = params.path ?? [];
  if (parts.length !== 2 || !parts.every(isSafePart)) return notFound();
  if (!process.env.BLOB_READ_WRITE_TOKEN) return notFound();

  try {
    const pathname = `${NEWSLETTER_BLOB_PREFIX}${parts[0]}/${parts[1]}`;
    const { list } = await import("@vercel/blob");
    const res = await list({ prefix: pathname, limit: 5 });
    const blob = res.blobs.find((b) => b.pathname === pathname);
    if (!blob) return notFound();

    const upstream = await fetch(blob.url);
    if (!upstream.ok || !upstream.body) return notFound();

    const ext = parts[1].split(".").pop()?.toLowerCase() ?? "";
    const contentType = CONTENT_TYPES[ext] ?? upstream.headers.get("content-type") ?? "application/octet-stream";

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        // Los navegadores la guardan 1 día; la red de Vercel, hasta 1 año.
        "Cache-Control": "public, max-age=86400, s-maxage=31536000",
      },
    });
  } catch (error) {
    console.error("Error entregando imagen de newsletter:", error);
    return notFound();
  }
}
