import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendPublishAlert, siteUrl } from "@/lib/page-alerts";
import { PAGE_KEYS, PAGE_LABELS, PAGE_PATHS, isPageKey } from "@/lib/page-visibility-shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Se ejecuta sola cada 15 minutos (ver vercel.json). Su único trabajo es AVISAR por correo que algo ya se publicó:
// los artículos y las páginas se abren solos en su hora exacta, sin depender de esta tarea.
//
// Cada aviso se envía una sola vez: antes de mandar el correo se "reserva" el aviso en la base de datos
// y, si el envío falla, se libera para reintentarlo en el minuto siguiente.
// Se eligió cada 15 minutos (y no cada minuto) para que la base de datos pueda "dormirse" entre una ejecución y otra.
// Solo se avisa de lo publicado en las últimas 24 horas (para no avisar de todo lo viejo).
const WINDOW_MS = 24 * 60 * 60 * 1000;

export async function GET(req: Request) {
  // Si CRON_SECRET está configurada en Vercel, solo Vercel puede ejecutar esta tarea.
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const now = new Date();
  const since = new Date(now.getTime() - WINDOW_MS);
  const base = siteUrl();
  const sent: string[] = [];

  try {
    // --- Artículos ---
    const articles = await prisma.article.findMany({
      where: { published: true, publishedAt: { lte: now, gte: since } },
      select: { id: true, title: true, slug: true, publishedAt: true, publishNotifiedFor: true },
    });

    for (const article of articles) {
      const at = article.publishedAt;
      if (!at) continue;
      if (article.publishNotifiedFor && article.publishNotifiedFor.getTime() === at.getTime()) continue;

      const claim = await prisma.article.updateMany({
        where: {
          id: article.id,
          published: true,
          publishedAt: at,
          OR: [{ publishNotifiedFor: null }, { publishNotifiedFor: { not: at } }],
        },
        data: { publishNotifiedFor: at },
      });
      if (claim.count !== 1) continue; // otra ejecución ya se encargó

      const result = await sendPublishAlert({ kind: "artículo", title: article.title, url: `${base}/blog/${article.slug}`, at });
      if (result === "failed") {
        await prisma.article.updateMany({ where: { id: article.id, publishNotifiedFor: at }, data: { publishNotifiedFor: null } });
      } else if (result === "sent") {
        sent.push(`artículo: ${article.title}`);
      }
    }

    // --- Páginas programadas ---
    const pages = await prisma.pageVisibility.findMany({
      where: { mode: "scheduled", publishAt: { lte: now, gte: since } },
    });

    for (const page of pages) {
      const at = page.publishAt;
      if (!at || !isPageKey(page.key)) continue;
      if (page.notifiedFor && page.notifiedFor.getTime() === at.getTime()) continue;

      const claim = await prisma.pageVisibility.updateMany({
        where: {
          key: page.key,
          mode: "scheduled",
          publishAt: at,
          OR: [{ notifiedFor: null }, { notifiedFor: { not: at } }],
        },
        data: { notifiedFor: at },
      });
      if (claim.count !== 1) continue;

      const result = await sendPublishAlert({
        kind: "página",
        title: PAGE_LABELS[page.key],
        url: `${base}${PAGE_PATHS[page.key]}`,
        at,
      });
      if (result === "failed") {
        await prisma.pageVisibility.updateMany({ where: { key: page.key, notifiedFor: at }, data: { notifiedFor: null } });
      } else if (result === "sent") {
        sent.push(`página: ${PAGE_LABELS[page.key]}`);
      }
    }

    return NextResponse.json({ ok: true, checkedPages: PAGE_KEYS.length, notified: sent });
  } catch (error) {
    console.error("Error en la tarea de avisos de publicación:", error);
    return NextResponse.json({ error: "Error en la tarea." }, { status: 500 });
  }
}
