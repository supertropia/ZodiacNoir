import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ensureDefaultReadingServices } from "@/lib/reading-services";
import { formatUsd } from "@/lib/lecturas";
import { ReadingServiceRowActions } from "@/components/admin/ReadingServiceRowActions";

export const metadata = { title: "Servicios de lecturas · Panel" };
export const dynamic = "force-dynamic";

export default async function AdminReadingServicesPage() {
  await ensureDefaultReadingServices();
  const services = await prisma.readingService.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">
            <Link href="/admin/lecturas" className="hover:text-gold">← Pedidos de lecturas</Link>
          </p>
          <h1 className="mt-2 font-display text-3xl text-gold-pale">Servicios de lecturas</h1>
          <p className="mt-2 max-w-2xl font-body text-lg text-gold-pale/80">
            Acá creas y editas los servicios que se ven en la página de Lecturas: precio, descripción, preguntas frecuentes, imágenes, ejemplo de muestra y SEO.
            El orden de esta lista es el orden en el sitio.
          </p>
        </div>
        <Link
          href="/admin/lecturas/servicios/nuevo"
          className="focus-ring rounded-full bg-gold px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
        >
          + Agregar servicio
        </Link>
      </header>

      <ul className="space-y-4">
        {services.map((s, i) => (
          <li key={s.id} className="rounded-2xl border border-gold/25 bg-noir-surface/50 p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl text-gold-pale">{s.name}</h2>
                <p className="mt-1 font-ui text-sm text-gold-pale/80">
                  {formatUsd(s.priceUsd)} ·{" "}
                  <span className={s.published ? "text-gold" : "text-wine-bright"}>
                    {s.published ? "Publicado" : "Oculto (solo lo ves tú)"}
                  </span>
                </p>
                <p className="mt-1 font-ui text-xs text-gold-dim">
                  {s.faq && Array.isArray(s.faq) ? (s.faq as unknown[]).length : 0} preguntas · {s.samplePages.length} páginas de ejemplo · {s.sampleImages.length} imágenes de muestra
                </p>
              </div>
              <ReadingServiceRowActions id={s.id} name={s.name} published={s.published} isFirst={i === 0} isLast={i === services.length - 1} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
