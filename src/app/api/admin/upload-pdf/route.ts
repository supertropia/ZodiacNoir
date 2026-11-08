import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { requireAdminSession } from "@/lib/require-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PDF_UPLOAD_PREFIX = "zodiac-noir/";
const PDF_MAX_BYTES = 100 * 1024 * 1024; // 100 MB

// Los PDF pesados no caben en una ruta normal de Vercel (el límite ronda los 4,5 MB), así que se suben
// directo desde el navegador a Vercel Blob. Esta ruta solo entrega el permiso (un "token" de un solo uso)
// y únicamente a la administración. El archivo nunca pasa por acá.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as HandleUploadBody | null;
  if (!body) return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const session = await requireAdminSession();
        if (!session) throw new Error("No autorizado.");
        if (!pathname.startsWith(PDF_UPLOAD_PREFIX)) throw new Error("Ruta de subida no permitida.");
        return {
          allowedContentTypes: ["application/pdf"],
          maximumSizeInBytes: PDF_MAX_BYTES,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {},
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Error preparando la subida de PDF:", error);
    const message = error instanceof Error && error.message === "No autorizado." ? "No autorizado." : "No se pudo preparar la subida del PDF.";
    return NextResponse.json({ error: message }, { status: message === "No autorizado." ? 403 : 400 });
  }
}
