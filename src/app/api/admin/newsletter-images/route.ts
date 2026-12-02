import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_NEWSLETTER_IMAGE_BYTES,
  NEWSLETTER_BLOB_PREFIX,
  cleanFileName,
  cleanFolderName,
  isSafePart,
  publicPathFor,
  type NewsletterImage,
} from "@/lib/newsletter-images";

export const dynamic = "force-dynamic";

const NOT_CONFIGURED = {
  error:
    "El almacenamiento de archivos todavía no está activado en Vercel (Storage → Blob). Cuando lo conectes, esta sección funcionará sola.",
};

/** Lista todas las imágenes de newsletters, ordenadas por carpeta. */
export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json(NOT_CONFIGURED, { status: 501 });

  try {
    const { list } = await import("@vercel/blob");
    const images: NewsletterImage[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 10; page++) {
      const res = await list({ prefix: NEWSLETTER_BLOB_PREFIX, limit: 1000, cursor });
      for (const b of res.blobs) {
        const rest = b.pathname.slice(NEWSLETTER_BLOB_PREFIX.length).split("/");
        if (rest.length !== 2) continue;
        const [folder, name] = rest;
        images.push({
          folder,
          name,
          path: publicPathFor(folder, name),
          size: b.size,
          uploadedAt: new Date(b.uploadedAt).toISOString(),
        });
      }
      if (!res.hasMore) break;
      cursor = res.cursor;
    }
    return NextResponse.json({ images });
  } catch (error) {
    console.error("Error listando imágenes de newsletter:", error);
    return NextResponse.json({ error: "No se pudo cargar la lista de imágenes." }, { status: 500 });
  }
}

/** Sube una imagen a la carpeta de un newsletter. Nunca pisa una imagen que ya existe. */
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json(NOT_CONFIGURED, { status: 501 });

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folder = cleanFolderName(String(formData.get("folder") ?? ""));

    if (!folder) {
      return NextResponse.json({ error: "Escribe el nombre de la carpeta del newsletter." }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No se recibió ningún archivo." }, { status: 400 });
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: `«${file.name}»: usa imágenes JPG, PNG o GIF (WebP y otros formatos no se ven bien en todos los correos).` },
        { status: 400 }
      );
    }
    // El panel manda el nombre ya armado (fecha + número + nombre original); si no viene, se usa el del archivo.
    const name = cleanFileName(String(formData.get("name") || file.name));
    if (!name) {
      return NextResponse.json({ error: `«${file.name}»: no se pudo usar ese nombre de archivo.` }, { status: 400 });
    }
    if (file.size > MAX_NEWSLETTER_IMAGE_BYTES) {
      return NextResponse.json({ error: `«${file.name}» supera los 5 MB.` }, { status: 400 });
    }

    const pathname = `${NEWSLETTER_BLOB_PREFIX}${folder}/${name}`;
    const { list, put } = await import("@vercel/blob");

    // Si ya existe una imagen con ese nombre en esa carpeta, no se pisa (puede estar en un correo ya enviado).
    const existing = await list({ prefix: pathname, limit: 5 });
    if (existing.blobs.some((b) => b.pathname === pathname)) {
      return NextResponse.json(
        { error: `«${name}» ya existe en la carpeta «${folder}». Cámbiale el nombre al archivo y vuelve a subirlo.` },
        { status: 409 }
      );
    }

    await put(pathname, file, { access: "public", addRandomSuffix: false, contentType: file.type });
    return NextResponse.json({ ok: true, folder, name, path: publicPathFor(folder, name) });
  } catch (error) {
    console.error("Error subiendo imagen de newsletter:", error);
    return NextResponse.json({ error: "No se pudo subir la imagen." }, { status: 500 });
  }
}

/** Borra una imagen. Si el correo ya se envió con esa imagen, dejará de verse. */
export async function DELETE(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json(NOT_CONFIGURED, { status: 501 });

  try {
    const body = (await req.json().catch(() => ({}))) as { folder?: string; name?: string };
    const folder = String(body.folder ?? "");
    const name = String(body.name ?? "");
    if (!isSafePart(folder) || !isSafePart(name)) {
      return NextResponse.json({ error: "Imagen no válida." }, { status: 400 });
    }

    const pathname = `${NEWSLETTER_BLOB_PREFIX}${folder}/${name}`;
    const { list, del } = await import("@vercel/blob");
    const res = await list({ prefix: pathname, limit: 5 });
    const blob = res.blobs.find((b) => b.pathname === pathname);
    if (!blob) return NextResponse.json({ error: "No encontré esa imagen." }, { status: 404 });

    await del(blob.url);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error borrando imagen de newsletter:", error);
    return NextResponse.json({ error: "No se pudo borrar la imagen." }, { status: 500 });
  }
}
