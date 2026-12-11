import Link from "next/link";
import { prisma, safeQuery } from "@/lib/prisma";
import { livePublicationFilter } from "@/lib/publication";
import { signs } from "@/data/signs";
import { getPageState } from "@/lib/page-visibility";
import { formatArDateTime, type PageKey } from "@/lib/page-visibility-shared";
import { TrackedLinkMenu } from "@/components/admin/TrackedLinkMenu";
import { loadCategoryRows } from "@/lib/store-categories";

export const metadata = { title: "Enlaces para compartir · Panel" };
export const dynamic = "force-dynamic";

type Item = { path: string; label: string; note?: string; pageKey?: PageKey };

// Páginas del sitio. Las que tienen pageKey se pueden ocultar desde «Visibilidad»; igual se puede dejar su enlace listo.
const SITE_PAGES: Item[] = [
  { path: "/", label: "Página principal" },
  {
    path: "/guia-2027",
    label: "Guía Astrológica 2027 (con adelanto gratis)",
    note: "Página propia con la portada de la guía, el botón de compra y el formulario del adelanto gratis.",
  },
  { path: "/signos", label: "Signos (listado de los doce)" },
  { path: "/blog", label: "Blog (todos los artículos)" },
  { path: "/membresia", label: "Membresía" },
  { path: "/tienda", label: "Tienda (portada)" },
  { path: "/newsletter", label: "Newsletter (suscripción)" },
  { path: "/lecturas", label: "Lecturas personalizadas", pageKey: "lecturas" },
  { path: "/lecturas/condiciones", label: "Lecturas: condiciones y reembolsos" },
  { path: "/comunidad", label: "Comunidad", pageKey: "comunidad" },
  { path: "/cursos", label: "Cursos", pageKey: "cursos" },
  { path: "/efemerides", label: "Efemérides astrológicas" },
  { path: "/sobre-nosotros", label: "Sobre nosotros" },
  { path: "/contacto", label: "Contacto" },
];

function Row({ item, badge }: { item: Item; badge?: { text: string; className: string } }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/15 bg-noir-surface/40 px-4 py-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-base text-gold-pale">{item.label}</h3>
          {badge && (
            <span className={`rounded-full px-2.5 py-0.5 font-ui text-xs uppercase tracking-wide ${badge.className}`}>
              {badge.text}
            </span>
          )}
        </div>
        <p className="font-ui text-xs text-gold-dim">{item.path}</p>
        {item.note && <p className="mt-1 font-ui text-xs text-gold-pale/75">{item.note}</p>}
      </div>
      <TrackedLinkMenu path={item.path} label="Copiar enlace" />
    </li>
  );
}

export default async function AdminEnlacesPage() {
  const [lecturas, comunidad, cursos, carrito, categoryRows, articles] = await Promise.all([
    getPageState("lecturas"),
    getPageState("comunidad"),
    getPageState("cursos"),
    getPageState("carrito"),
    loadCategoryRows(),
    safeQuery(() =>
      prisma.article.findMany({
        where: livePublicationFilter(),
        select: { slug: true, title: true },
        orderBy: { publishedAt: "desc" },
        take: 200,
      })
    ),
  ]);
  const states = { lecturas, comunidad, cursos, carrito };

  // Secciones de la tienda: cada categoría principal tiene su propio enlace, que abre la tienda ya ubicada en esa parte.
  const storeSections: Item[] = categoryRows
    .filter((c) => c.parentId === null && c.visible)
    .map((c) => ({
      path: `/tienda#seccion-${c.slug}`,
      label: `Tienda · sección ${c.name}`,
      note: `Abre la tienda directo en la parte de «${c.name}», con la página ya ubicada ahí.`,
    }));

  function badgeFor(item: Item): { text: string; className: string } | undefined {
    if (!item.pageKey) return undefined;
    const state = states[item.pageKey];
    if (state.live) return { text: "Visible", className: "bg-green-800/40 text-green-300" };
    if (state.mode === "scheduled" && state.publishAt) {
      return { text: `Se abre ${formatArDateTime(state.publishAt)}`, className: "bg-gold/25 text-gold-bright" };
    }
    return { text: "Oculta ahora", className: "bg-gold/15 text-gold-dim" };
  }

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-display text-3xl text-gold-pale">Enlaces para compartir</h1>
        <p className="mt-2 max-w-3xl font-body text-lg leading-relaxed text-gold-pale/80">
          Todas las páginas del sitio en un solo lugar. Toca «Copiar enlace», elige la red donde lo vas a pegar (YouTube,
          Instagram, Facebook, TikTok, WhatsApp…) y el enlace se copia solo. Cada red tiene su propio enlace, así en{" "}
          <Link href="/admin/estadisticas" className="text-gold underline hover:text-gold-bright">
            Estadísticas
          </Link>{" "}
          ves cuántas visitas llegaron de cada una.
        </p>
        <p className="mt-3 max-w-3xl font-ui text-sm text-gold-pale/75">
          Las páginas que hoy están ocultas (como Lecturas o Comunidad) también tienen su enlace: lo puedes dejar listo desde
          ahora. Mientras estén ocultas, quien abra el enlace verá «Próximamente», y apenas las abras desde Visibilidad el mismo
          enlace llevará a la página completa. Los enlaces de productos y categorías de la tienda están en{" "}
          <Link href="/admin/estadisticas" className="text-gold underline hover:text-gold-bright">
            Estadísticas
          </Link>
          .
        </p>
      </header>

      <section aria-labelledby="enlaces-sitio" className="space-y-3">
        <h2 id="enlaces-sitio" className="font-display text-2xl text-gold-pale">
          Páginas del sitio
        </h2>
        <ul className="space-y-3">
          {SITE_PAGES.map((item) => (
            <Row key={item.path} item={item} badge={badgeFor(item)} />
          ))}
        </ul>
      </section>

      {storeSections.length > 0 && (
        <section aria-labelledby="enlaces-tienda" className="space-y-3">
          <h2 id="enlaces-tienda" className="font-display text-2xl text-gold-pale">
            Secciones de la tienda
          </h2>
          <p className="max-w-3xl font-ui text-sm text-gold-pale/75">
            Usa estos enlaces para mostrar solo una parte de la tienda: por ejemplo, el de Imprimibles lleva a quien lo toca
            directo a los imprimibles y calendarios, sin pasar por el resto.
          </p>
          <ul className="space-y-3">
            {storeSections.map((item) => (
              <Row key={item.path} item={item} />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="enlaces-signos" className="space-y-3">
        <h2 id="enlaces-signos" className="font-display text-2xl text-gold-pale">
          Página de cada signo
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {signs.map((sign) => (
            <Row key={sign.slug} item={{ path: `/signos/${sign.slug}`, label: `${sign.glyph} ${sign.name}` }} />
          ))}
        </ul>
      </section>

      <details className="group rounded-xl border border-gold/20 bg-noir-surface/30">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className="text-gold transition-transform group-open:rotate-90">
            ▸
          </span>
          <span className="font-display text-xl text-gold-pale">Artículos publicados</span>
          <span className="rounded-full bg-gold/25 px-2.5 py-0.5 font-ui text-xs uppercase tracking-wide text-gold-bright">
            {articles.length}
          </span>
        </summary>
        <div className="border-t border-gold/15 p-5">
          {articles.length === 0 ? (
            <p className="font-ui text-sm text-gold-dim">Todavía no hay artículos publicados.</p>
          ) : (
            <ul className="space-y-3">
              {articles.map((a) => (
                <Row key={a.slug} item={{ path: `/blog/${a.slug}`, label: a.title }} />
              ))}
            </ul>
          )}
        </div>
      </details>
    </div>
  );
}
