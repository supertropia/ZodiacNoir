import { NextResponse } from "next/server";
import { prisma, safeQuery } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { getSign } from "@/data/signs";
import { estimateReadingMinutes } from "@/lib/slugify";
import { sanitizeArticleHtml, htmlToPlainText } from "@/lib/sanitize-html";
import { parsePublishDate, resolvePublishedAt } from "@/lib/publication";
import { normalizeSeoFields } from "@/lib/seo";
import { normalizeVideoField } from "@/lib/youtube";

export const dynamic = "force-dynamic";

const MAX_TITLE = 160;

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  if (!getSign(params.slug)) return NextResponse.json({ error: "Ese signo no existe." }, { status: 404 });

  const sign = await safeQuery(() => prisma.signContent.findUnique({ where: { slug: params.slug } }));
  return NextResponse.json({ sign });
}

// Guarda el contenido ampliado de un signo. Los doce signos son fijos: no se crean ni se renombran, solo se completan.
export async function PUT(req: Request, { params }: { params: { slug: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const sign = getSign(params.slug);
  if (!sign) return NextResponse.json({ error: "Ese signo no existe." }, { status: 404 });

  try {
    const body = await req.json();
    const str = (value: unknown) => (typeof value === "string" ? value : "");
    const isPublishing = Boolean(body.published);

    // Publicar (o programar) exige copete y contenido. Un borrador se puede guardar con campos vacíos.
    if (isPublishing && (!str(body.excerpt).trim() || !str(body.content).trim())) {
      return NextResponse.json(
        { error: "Para publicar hacen falta el copete y el contenido. Puedes guardarlo como borrador y completarlo después." },
        { status: 400 }
      );
    }

    const title = str(body.title).replace(/\s+/g, " ").trim();
    if (title.length > MAX_TITLE) {
      return NextResponse.json({ error: `El título es demasiado largo (máximo ${MAX_TITLE} caracteres).` }, { status: 400 });
    }

    const { date: requestedDate, error: dateError } = parsePublishDate(body.publishedAt);
    if (dateError) return NextResponse.json({ error: dateError }, { status: 400 });

    const seo = normalizeSeoFields(body);
    if (!seo.ok) return NextResponse.json({ error: seo.error }, { status: 400 });

    const video = normalizeVideoField(body.videoUrl);
    if (!video.ok) return NextResponse.json({ error: video.error }, { status: 400 });

    const current = await safeQuery(() => prisma.signContent.findUnique({ where: { slug: sign.slug } }));

    const cleanContent = sanitizeArticleHtml(str(body.content));
    const posX = Number(body.coverImagePosX);
    const posY = Number(body.coverImagePosY);

    const data = {
      title: title || null,
      excerpt: str(body.excerpt).trim(),
      content: cleanContent,
      coverImage: str(body.coverImage).trim() || null,
      coverImagePosX: Number.isFinite(posX) ? Math.min(100, Math.max(0, Math.round(posX))) : 50,
      coverImagePosY: Number.isFinite(posY) ? Math.min(100, Math.max(0, Math.round(posY))) : 50,
      featuredProductId: str(body.featuredProductId).trim() || null,
      videoUrl: video.value,
      isPremium: Boolean(body.isPremium),
      published: isPublishing,
      publishedAt: resolvePublishedAt({
        published: isPublishing,
        requested: requestedDate,
        current: current?.publishedAt ?? null,
      }),
      readingTimeMin: estimateReadingMinutes(htmlToPlainText(cleanContent)),
      ...seo.data,
    };

    // Si el motor de Prisma falla al azar (error intermitente conocido), se reintenta solo.
    await safeQuery(() =>
      prisma.signContent.upsert({
        where: { slug: sign.slug },
        update: data,
        create: { slug: sign.slug, ...data },
      })
    );

    // Comprobación final: se vuelve a leer desde la base de datos antes de decir "guardado".
    const verified = await safeQuery(() =>
      prisma.signContent.findUnique({ where: { slug: sign.slug }, select: { slug: true } })
    );
    if (!verified) {
      console.error("El contenido del signo se guardó pero no se pudo leer de vuelta:", sign.slug);
      return NextResponse.json(
        { error: "El servidor no pudo confirmar que los cambios quedaran guardados." },
        { status: 500 }
      );
    }

    return NextResponse.json({ sign: { slug: sign.slug } });
  } catch (error) {
    console.error("Error guardando el contenido de un signo:", error);
    return NextResponse.json({ error: "No se pudo guardar el contenido del signo." }, { status: 500 });
  }
}

// Borra el contenido ampliado y devuelve el signo a la ficha simple de siempre.
export async function DELETE(_req: Request, { params }: { params: { slug: string } }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  if (!getSign(params.slug)) return NextResponse.json({ error: "Ese signo no existe." }, { status: 404 });

  try {
    await prisma.signContent.deleteMany({ where: { slug: params.slug } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error borrando el contenido de un signo:", error);
    return NextResponse.json({ error: "No se pudo borrar el contenido del signo." }, { status: 500 });
  }
}
