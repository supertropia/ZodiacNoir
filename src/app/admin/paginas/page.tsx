import Link from "next/link";
import { getAllPageSeo } from "@/lib/page-seo";
import { SEO_PAGES, summarizePageSeo, type SeoPage } from "@/lib/page-seo-shared";

export const metadata = { title: "Páginas y SEO · Panel" };
export const dynamic = "force-dynamic";

function Row({ page, stored }: { page: SeoPage; stored: Parameters<typeof summarizePageSeo>[1] }) {
  const s = summarizePageSeo(page, stored);
  const status = s.complete ? "Completo" : s.hasAny ? `Faltan ${s.total - s.ok}` : "Sin SEO propio";
  const tone = s.complete
    ? "bg-green-700 text-white dark:bg-green-500 dark:text-black"
    : s.hasAny
      ? "bg-gold text-noir-bg"
      : "bg-gold-dim text-noir-bg";
  return (
    <li>
      <Link
        href={`/admin/paginas/${page.key}`}
        className="focus-ring flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/35 bg-noir-surface px-5 py-4 transition hover:border-gold"
      >
        <span className="min-w-0">
          <span className="block font-ui text-base font-semibold text-gold-pale">{page.label}</span>
          <span className="block font-ui text-sm text-gold-dim">zodiacnoirweb.com{page.path === "/" ? "" : page.path}</span>
        </span>
        <span className="flex items-center gap-3">
          <span className="font-ui text-sm text-gold-dim">
            {s.ok} de {s.total} en orden
          </span>
          <span className={`rounded-full px-3 py-1 font-ui text-xs font-semibold uppercase tracking-wide ${tone}`}>{status}</span>
          <span className="font-ui text-sm font-semibold text-gold">Editar →</span>
        </span>
      </Link>
    </li>
  );
}

export default async function AdminPagesSeoPage() {
  const all = await getAllPageSeo();
  const groups: Array<{ title: string; help: string; pages: SeoPage[] }> = [
    {
      title: "Páginas del sitio",
      help: "Entra en cada una para completar su formulario SEO.",
      pages: SEO_PAGES.filter((p) => p.group === "Páginas"),
    },
    {
      title: "Los doce signos",
      help: "Cada signo tiene su propia página y su propio SEO.",
      pages: SEO_PAGES.filter((p) => p.group === "Los doce signos"),
    },
  ];

  return (
    <div>
      <h1 className="font-display text-3xl text-gold-pale">Páginas y SEO</h1>
      <p className="mt-2 max-w-2xl font-body text-lg text-gold-pale/85">
        Aquí completas lo que lee Google de cada página fija del sitio. Los artículos, los productos y cada lectura tienen
        su SEO dentro de su propio formulario.
      </p>

      <div className="mt-8 space-y-10">
        {groups.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h2 className="font-display text-2xl text-gold-pale">{group.title}</h2>
            <p className="mb-4 mt-1 font-ui text-sm text-gold-dim">{group.help}</p>
            <ul className="space-y-3">
              {group.pages.map((page) => (
                <Row key={page.key} page={page} stored={all[page.key]} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
