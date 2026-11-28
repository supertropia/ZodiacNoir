import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ensureDefaultReadingServices } from "@/lib/reading-services";
import { formatUsd } from "@/lib/lecturas";
import { getReadingsEnabled } from "@/lib/site-settings";
import { ReadingServiceRowActions } from "@/components/admin/ReadingServiceRowActions";

/** Si el informe de ejemplo se cargó como un PDF (en vez de imágenes), devuelve su dirección. */
function samplePdfOf(pages: string[]): string | undefined {
  return pages.find((u) => /\.pdf($|[?#])/i.test(u));
}

export const metadata = { title: "Servicios de lecturas · Panel" };
export const dynamic = "force-dynamic";

export default async function AdminReadingServicesPage() {
  await ensureDefaultReadingServices();
  const services = await prisma.readingService.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const pageOpen = await getReadingsEnabled();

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

      {/* Dos niveles, explicados en palabras simples */}
      <section
        className={`rounded-2xl border p-5 ${pageOpen ? "border-gold/40 bg-gold/5" : "border-wine-bright/40 bg-wine/10"}`}
      >
        <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Paso 1 · La página de Lecturas</p>
        <h2 className="mt-1 font-display text-xl text-gold-pale">
          {pageOpen ? "La página de Lecturas está ABIERTA al público" : "La página de Lecturas está CERRADA al público"}
        </h2>
        <p className="mt-2 max-w-2xl font-ui text-sm leading-relaxed text-gold-pale/80">
          {pageOpen
            ? "Las personas ven los servicios que tengan tildado «Mostrar en el sitio»."
            : "Por ahora el público ve «Próximamente» y no ve ningún servicio, aunque estén tildados. Tú sí los ves para probarlos."}{" "}
          <Link href="/admin/lecturas" className="text-gold underline">
            Abrir, cerrar o programar la página →
          </Link>
        </p>
        <p className="mt-4 font-ui text-xs uppercase tracking-widest2 text-gold-dim">Paso 2 · Cada servicio</p>
        <p className="mt-1 max-w-2xl font-ui text-sm leading-relaxed text-gold-pale/80">
          Tilda el casillero de los servicios que quieres mostrar. Los que dejes sin tildar no los ve nadie más que tú.
          Con «Probar circuito» pides el servicio como si fueras una clienta (formulario, pago y correos) por solo USD 1, sin que nadie más lo vea.
        </p>
      </section>

      <ul className="space-y-4">
        {services.map((s, i) => (
          <li key={s.id} className="rounded-2xl border border-gold/25 bg-noir-surface/50 p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl text-gold-pale">{s.name}</h2>
                <p className="mt-1 font-ui text-sm text-gold-pale/80">
                  {formatUsd(s.priceUsd)} ·{" "}
                  <span className={s.published ? "text-gold" : "text-wine-bright"}>
                    {s.published ? "Se muestra en el sitio" : "Oculto (solo lo ves tú)"}
                  </span>
                </p>
                <p className="mt-1 font-ui text-xs text-gold-dim">
                  {s.faq && Array.isArray(s.faq) ? (s.faq as unknown[]).length : 0} preguntas · {s.sampleImages.length} imágenes de muestra
                </p>
                <p className="mt-1 font-ui text-xs">
                  {samplePdfOf(s.samplePages) ? (
                    <>
                      <span className="text-gold">Informe de ejemplo: PDF cargado. En la web aparece el botón «Ver informe de ejemplo (PDF)».</span>{" "}
                      <a href={samplePdfOf(s.samplePages)} target="_blank" rel="noopener noreferrer" className="text-gold-pale underline">
                        Abrir el PDF
                      </a>
                    </>
                  ) : s.samplePages.length > 0 ? (
                    <span className="text-gold">
                      Informe de ejemplo: {s.samplePages.length} {s.samplePages.length === 1 ? "página" : "páginas"} como imágenes. En la web aparece el botón «Ver informe de ejemplo» con visor.
                    </span>
                  ) : (
                    <span className="text-wine-bright">Informe de ejemplo: sin cargar. En la web no aparece el botón «Ver informe de ejemplo».</span>
                  )}
                </p>
              </div>
              <ReadingServiceRowActions id={s.id} name={s.name} slug={s.slug} published={s.published} isFirst={i === 0} isLast={i === services.length - 1} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
