import { NextResponse } from "next/server";
import { prisma, safeQuery } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { signs } from "@/data/signs";
import { categoryHref, loadCategoryRows } from "@/lib/store-categories";
import { getPageState } from "@/lib/page-visibility";
import { PAGE_PATHS, type PageKey } from "@/lib/page-visibility-shared";

export const dynamic = "force-dynamic";

export type LinkType = "pagina" | "signo" | "categoria" | "producto" | "regalo" | "articulo";

export type LinkItem = {
  type: LinkType;
  title: string;
  href: string;
  /** Aviso corto que se muestra junto al título (por ejemplo «Borrador» o «Aún oculta»). */
  note?: string;
};

// Páginas fijas de la web. Las tres marcadas con `key` pueden estar ocultas desde el panel (Visibilidad):
// siguen apareciendo para poder enlazarlas, con el aviso «Aún oculta».
const STATIC_PAGES: { title: string; href: string; key?: PageKey }[] = [
  { title: "Inicio", href: "/" },
  { title: "Blog (todos los artículos)", href: "/blog" },
  { title: "Signos del zodíaco (listado)", href: "/signos" },
  { title: "Efemérides", href: "/efemerides" },
  { title: "Tienda", href: "/tienda" },
  { title: "Membresía", href: "/membresia" },
  { title: "Lecturas personalizadas", href: PAGE_PATHS.lecturas, key: "lecturas" },
  { title: "Condiciones de las lecturas", href: "/lecturas/condiciones" },
  { title: "Cursos", href: PAGE_PATHS.cursos, key: "cursos" },
  { title: "Comunidad Zodiac Noir", href: PAGE_PATHS.comunidad, key: "comunidad" },
  { title: "Newsletter", href: "/newsletter" },
  { title: "Guía 2027", href: "/guia-2027" },
  { title: "Sobre nosotros", href: "/sobre-nosotros" },
  { title: "Contacto", href: "/contacto" },
  { title: "Política de privacidad", href: "/privacidad" },
  { title: "Términos y condiciones", href: "/terminos" },
];

// Lista usada por el botón "+ Enlace interno" del editor de artículos.
// Devuelve TODO lo que se puede enlazar (páginas, signos, categorías y productos de la tienda, regalos
// y artículos) con la dirección real de cada uno. El filtrado mientras se escribe lo hace el editor.
export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  // Páginas fijas, avisando cuáles todavía no están abiertas al público.
  const hiddenKeys = new Set<PageKey>();
  const keyed = STATIC_PAGES.filter((p) => p.key);
  await Promise.all(
    keyed.map(async (p) => {
      try {
        const state = await getPageState(p.key as PageKey);
        if (!state.live) hiddenKeys.add(p.key as PageKey);
      } catch {
        // Si no se puede saber, simplemente no se muestra el aviso.
      }
    })
  );
  const pages: LinkItem[] = STATIC_PAGES.map((p) => ({
    type: "pagina",
    title: p.title,
    href: p.href,
    note: p.key && hiddenKeys.has(p.key) ? "Aún oculta" : undefined,
  }));

  const signItems: LinkItem[] = signs.map((s) => ({
    type: "signo",
    title: s.name,
    href: `/signos/${s.slug}`,
  }));

  // Categorías visibles de la tienda.
  let categoryItems: LinkItem[] = [];
  try {
    const rows = await loadCategoryRows();
    categoryItems = rows
      .filter((row) => row.visible)
      .map((row) => ({ type: "categoria" as const, title: `Tienda: ${row.name}`, href: categoryHref(row.slug) }));
  } catch {
    categoryItems = [];
  }

  const [articles, products, gifts] = await Promise.all([
    safeQuery(() =>
      prisma.article.findMany({
        select: { title: true, slug: true, published: true, publishedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 1000,
      })
    ).catch(() => []),
    safeQuery(() =>
      prisma.product.findMany({
        where: { published: true },
        select: { id: true, title: true, slug: true, parentId: true, isCollection: true },
        orderBy: { createdAt: "desc" },
      })
    ).catch(() => []),
    safeQuery(() =>
      prisma.gift.findMany({
        where: { published: true },
        select: { title: true, slug: true },
        orderBy: { createdAt: "desc" },
      })
    ).catch(() => []),
  ]);

  // Cada producto tiene su propia página; los diseños viven dentro de su colección (no tienen página aparte)
  // y una colección sin diseños publicados tampoco se muestra al público.
  const parentsWithDesigns = new Set(products.map((p) => p.parentId).filter((id): id is string => Boolean(id)));
  const productItems: LinkItem[] = products
    .filter((p) => !p.parentId && (!p.isCollection || parentsWithDesigns.has(p.id)))
    .map((p) => ({ type: "producto" as const, title: p.title, href: `/tienda/${p.slug}` }));

  const giftItems: LinkItem[] = gifts.map((g) => ({ type: "regalo" as const, title: g.title, href: `/regalo/${g.slug}` }));

  const now = new Date();
  const articleItems: LinkItem[] = articles.map((a) => {
    let note: string | undefined;
    if (!a.published) note = "Borrador";
    else if (a.publishedAt && a.publishedAt > now) note = "Programado";
    return { type: "articulo" as const, title: a.title, href: `/blog/${a.slug}`, note };
  });

  const results: LinkItem[] = [
    ...pages,
    ...signItems,
    ...categoryItems,
    ...productItems,
    ...giftItems,
    ...articleItems,
  ];

  return NextResponse.json({ results });
}
