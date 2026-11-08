import { NextResponse } from "next/server";
import { COMMUNITY_IMAGE_MAX_BYTES, getMemberViewer } from "@/lib/community";

export const dynamic = "force-dynamic";

// Subida de una imagen para una publicación de la Comunidad (solo miembros).
// El navegador ya la achica antes de enviarla; acá se controla el tipo real y el peso máximo.
export async function POST(req: Request) {
  const viewer = await getMemberViewer();
  if (!viewer) return NextResponse.json({ error: "La Comunidad es exclusiva para miembros." }, { status: 403 });

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "La subida de imágenes no está disponible por ahora." }, { status: 501 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No se recibió ninguna imagen." }, { status: 400 });
    if (file.size > COMMUNITY_IMAGE_MAX_BYTES) {
      return NextResponse.json({ error: `La imagen no puede superar los ${COMMUNITY_IMAGE_MAX_BYTES / (1024 * 1024)} MB.` }, { status: 400 });
    }

    // Se revisa el contenido real del archivo (no solo lo que dice el nombre): JPEG, PNG o WebP.
    const bytes = new Uint8Array(await file.arrayBuffer());
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    const isWebp =
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
    if (!isJpeg && !isPng && !isWebp) {
      return NextResponse.json({ error: "Solo se aceptan imágenes JPG, PNG o WebP." }, { status: 400 });
    }

    const ext = isJpeg ? "jpg" : isPng ? "png" : "webp";
    const { put } = await import("@vercel/blob");
    const blob = await put(`zodiac-noir/comunidad/${viewer.id}-${Date.now()}.${ext}`, new Blob([bytes], { type: `image/${isJpeg ? "jpeg" : ext}` }), {
      access: "public",
      addRandomSuffix: true,
    });
    return NextResponse.json({ url: blob.url });
  } catch (error) {
    console.error("Error subiendo imagen de la Comunidad:", error);
    return NextResponse.json({ error: "No se pudo subir la imagen." }, { status: 500 });
  }
}
