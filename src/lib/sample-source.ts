// De dónde sale la muestra gratis de un producto. Lo usan «Ver cómo es por dentro» (/api/muestra/ver)
// y el envío por correo (/api/muestra/solicitar), para que los dos den siempre la misma muestra.

import type { Product } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type SampleSource = {
  /** Dirección del PDF de muestra; null si ni el producto ni su familia tienen una. */
  url: string | null;
  /** Producto al que lleva el botón «Ver el producto en la tienda» del correo (la colección, si es un diseño). */
  landingSlug: string;
  landingTitle: string;
};

/**
 * Busca la muestra de un producto, en este orden:
 *  1) la propia;
 *  2) si es un diseño: la de su colección;
 *  3) si es un diseño: la de otro diseño de la misma colección;
 *  4) si es una colección: la de su primer diseño que tenga muestra.
 * Así todos los diseños pueden mostrar «Ver cómo es por dentro», aunque todavía no tengan su muestra propia.
 */
export async function resolveSample(product: Product): Promise<SampleSource> {
  // Producto común o colección.
  if (!product.parentId) {
    const own: SampleSource = { url: product.sampleUrl || null, landingSlug: product.slug, landingTitle: product.title };
    if (own.url || !product.isCollection) return own;
    const designs = await prisma.product.findMany({
      where: { parentId: product.id, published: true },
      orderBy: { createdAt: "asc" },
      select: { sampleUrl: true },
    });
    return { ...own, url: designs.find((d) => d.sampleUrl)?.sampleUrl || null };
  }

  // Un diseño: su colección es la página a la que lleva el correo.
  const parent = await prisma.product.findFirst({ where: { id: product.parentId, published: true } });
  const landingSlug = parent ? parent.slug : product.slug;
  const landingTitle = parent ? parent.title : product.title;

  if (product.sampleUrl) return { url: product.sampleUrl, landingSlug, landingTitle };
  if (parent?.sampleUrl) return { url: parent.sampleUrl, landingSlug, landingTitle };

  const siblings = await prisma.product.findMany({
    where: { parentId: product.parentId, published: true, id: { not: product.id } },
    orderBy: { createdAt: "asc" },
    select: { sampleUrl: true },
  });
  return { url: siblings.find((s) => s.sampleUrl)?.sampleUrl || null, landingSlug, landingTitle };
}
