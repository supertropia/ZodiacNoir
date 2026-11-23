import { prisma, safeQuery } from "@/lib/prisma";
import { formatUsdAmount } from "@/lib/pricing";

export type GuiaProduct = { slug: string; title: string; price: string | null };

/** La Guía Astrológica 2027 (producto estrella) tal como está cargada en la tienda, o null si todavía no existe. */
export async function findGuiaProduct(): Promise<GuiaProduct | null> {
  try {
    const row = await safeQuery(() =>
      prisma.product.findFirst({
        where: {
          published: true,
          parentId: null,
          AND: [
            { title: { contains: "2027" } },
            { OR: [{ title: { contains: "Guía", mode: "insensitive" } }, { title: { contains: "Guia", mode: "insensitive" } }] },
          ],
        },
        orderBy: { createdAt: "desc" },
        select: { slug: true, title: true, priceUsd: true },
      })
    );
    if (!row) return null;
    return { slug: row.slug, title: row.title, price: row.priceUsd && row.priceUsd > 0 ? formatUsdAmount(row.priceUsd) : null };
  } catch {
    return null;
  }
}
