import { prisma, safeQuery } from "@/lib/prisma";
import { formatUsdAmount } from "@/lib/pricing";
import { findGuiaProduct } from "@/lib/guia";

// Producto del bloque «Siguiente paso» de los artículos y de las páginas de los signos.
// Orden de prioridad:
//   1. El producto destacado de ese artículo (si está publicado).
//   2. El producto que elijas en Admin › Bloque «Siguiente paso» (se guarda en SiteSetting, no hace falta tocar código).
//   3. La Guía Astrológica 2027.
//   4. Si tampoco existe, el producto publicado más reciente de la tienda (así el bloque nunca queda vacío).

export type NextStepProductData = { slug: string; title: string; price: string | null };

const KEY = "next_step_product";

type ProductLike = { slug: string; title: string; priceUsd: number | null; published: boolean };

function toData(p: { slug: string; title: string; priceUsd: number | null }): NextStepProductData {
  return { slug: p.slug, title: p.title, price: p.priceUsd && p.priceUsd > 0 ? formatUsdAmount(p.priceUsd) : null };
}

/** El «slug» del producto elegido en el panel, o null si no se eligió ninguno (entonces va la Guía 2027). */
export async function getNextStepProductSlug(): Promise<string | null> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: KEY } }));
    const value = row?.value?.trim();
    return value ? value : null;
  } catch {
    return null;
  }
}

export async function setNextStepProductSlug(slug: string | null): Promise<void> {
  if (!slug) {
    await prisma.siteSetting.deleteMany({ where: { key: KEY } });
    return;
  }
  await prisma.siteSetting.upsert({ where: { key: KEY }, update: { value: slug }, create: { key: KEY, value: slug } });
}

/** Decide qué producto muestra el bloque «Siguiente paso». `featured` es el producto destacado del artículo (si lo tiene). */
export async function resolveNextStepProduct(featured?: ProductLike | null): Promise<NextStepProductData | null> {
  if (featured && featured.published) return toData(featured);
  try {
    const slug = await getNextStepProductSlug();
    if (slug) {
      const row = await safeQuery(() =>
        prisma.product.findFirst({
          where: { slug, published: true },
          select: { slug: true, title: true, priceUsd: true },
        })
      );
      if (row) return toData(row);
    }
  } catch {
    // si falla, se usa la Guía 2027
  }
  const guia = await findGuiaProduct();
  if (guia) return guia;
  return findLatestProduct();
}

/** Último recurso para que el bloque nunca quede vacío: el producto publicado más reciente de la tienda. */
async function findLatestProduct(): Promise<NextStepProductData | null> {
  try {
    const row = await safeQuery(() =>
      prisma.product.findFirst({
        where: { published: true, parentId: null },
        orderBy: { createdAt: "desc" },
        select: { slug: true, title: true, priceUsd: true },
      })
    );
    return row ? toData(row) : null;
  } catch {
    return null;
  }
}
