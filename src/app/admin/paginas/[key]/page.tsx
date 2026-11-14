import Link from "next/link";
import { notFound } from "next/navigation";
import { PageSeoForm } from "@/components/admin/PageSeoForm";
import { getPageSeo } from "@/lib/page-seo";
import { getSeoPage, storedToValues } from "@/lib/page-seo-shared";

export const metadata = { title: "SEO de la página · Panel" };
export const dynamic = "force-dynamic";

export default async function AdminPageSeoEdit({ params }: { params: { key: string } }) {
  const page = getSeoPage(params.key);
  if (!page) notFound();

  const stored = await getPageSeo(page.key);

  return (
    <div>
      <Link href="/admin/paginas" className="font-ui text-sm text-gold hover:text-gold-bright">
        ← Todas las páginas
      </Link>
      <h1 className="mt-3 font-display text-3xl text-gold-pale">{page.label}</h1>
      <p className="mb-8 mt-2 font-ui text-sm text-gold-dim">
        Dirección pública:{" "}
        <a href={page.path} target="_blank" rel="noreferrer" className="text-gold underline hover:text-gold-bright">
          zodiacnoirweb.com{page.path === "/" ? "" : page.path} ↗
        </a>
      </p>
      <PageSeoForm page={page} initial={storedToValues(stored)} />
    </div>
  );
}
