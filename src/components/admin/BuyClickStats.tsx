import { getBuyClickReport } from "@/lib/buy-clicks";
import { READING_CTA_KINDS, getCtaReport, getReadingCtaReport, type ReadingCtaKind } from "@/lib/home-cta";

const NUMBER_FORMAT = new Intl.NumberFormat("es-AR");
const fmt = (n: number) => NUMBER_FORMAT.format(n);

function pageLabel(path: string): string {
  if (path === "/tienda") return "Tienda (listado)";
  if (path === "/lecturas") return "Lecturas";
  if (path === "/membresia") return "Membresía";
  return path;
}

/** Bloque de Estadísticas: cuánta gente tocó un botón de compra (por método, página y fuente) y los botones de la portada. */
export async function BuyClickStats() {
  const report = await getBuyClickReport();
  const ctaRows = await getCtaReport();
  const readingRows = await getReadingCtaReport();

  return (
    <>
      <section aria-labelledby="clics-compra" className="mt-6 rounded-xl border border-gold/25 bg-noir-surface/50 p-5 sm:p-6">
        <h2 id="clics-compra" className="font-display text-xl text-gold-pale">
          Clics en los botones de compra
        </h2>
        <p className="mt-1 max-w-3xl font-ui text-sm leading-relaxed text-gold-pale/80">
          Cuántas veces alguien tocó «Comprar» (Mercado Pago, PayPal o Amazon). Es un clic en el botón, no una compra: las compras
          reales están en Ventas. No se cuentan tus propias pruebas (cuenta de administración, equipos marcados como «no contar» ni
          robots). Empieza a contar desde que se publicó este cambio.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-gold/20 bg-noir-surface/50 p-5 sm:col-span-3 lg:col-span-1">
            <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Clics en total</p>
            <p className="mt-1 font-display text-3xl text-gold">{fmt(report.total.total)}</p>
            <p className="mt-1 font-ui text-xs text-gold-dim">
              Últimos 7 días: {fmt(report.total.last7)} · Últimos 30 días: {fmt(report.total.last30)}
            </p>
          </div>
          {report.byMethod.map((m) => (
            <div key={m.method} className="rounded-xl border border-gold/20 bg-noir-surface/50 p-5">
              <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">{m.label}</p>
              <p className="mt-1 font-display text-3xl text-gold">{fmt(m.stats.total)}</p>
              <p className="mt-1 font-ui text-xs text-gold-dim">
                7 días: {fmt(m.stats.last7)} · 30 días: {fmt(m.stats.last30)}
              </p>
            </div>
          ))}
        </div>

        <h3 className="mt-6 font-ui text-sm font-semibold text-gold-pale">Dónde se hicieron los clics</h3>
        {report.byPage.length === 0 ? (
          <p className="mt-2 font-ui text-sm text-gold-pale">Todavía no hay clics para mostrar.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[22rem] text-left font-ui text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-gold-dim">
                  <th className="py-2 pr-4 font-medium">Página</th>
                  <th className="py-2 pr-4 text-right font-medium">Total</th>
                  <th className="py-2 pr-4 text-right font-medium">7 días</th>
                  <th className="py-2 text-right font-medium">30 días</th>
                </tr>
              </thead>
              <tbody>
                {report.byPage.map((row) => (
                  <tr key={row.path} className="border-t border-gold/15 text-gold-pale">
                    <td className="py-2 pr-4 break-all">{pageLabel(row.path)}</td>
                    <td className="py-2 pr-4 text-right">{fmt(row.stats.total)}</td>
                    <td className="py-2 pr-4 text-right">{fmt(row.stats.last7)}</td>
                    <td className="py-2 text-right">{fmt(row.stats.last30)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3 className="mt-6 font-ui text-sm font-semibold text-gold-pale">De dónde llegaron quienes tocaron «Comprar»</h3>
        {report.bySource.length === 0 ? (
          <p className="mt-2 font-ui text-sm text-gold-pale">Todavía no hay clics con fuente para mostrar.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[22rem] text-left font-ui text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-gold-dim">
                  <th className="py-2 pr-4 font-medium">Fuente</th>
                  <th className="py-2 pr-4 text-right font-medium">Total</th>
                  <th className="py-2 pr-4 text-right font-medium">7 días</th>
                  <th className="py-2 text-right font-medium">30 días</th>
                </tr>
              </thead>
              <tbody>
                {report.bySource.map((row) => (
                  <tr key={row.source} className="border-t border-gold/15 text-gold-pale">
                    <td className="py-2 pr-4">{row.label}</td>
                    <td className="py-2 pr-4 text-right">{fmt(row.stats.total)}</td>
                    <td className="py-2 pr-4 text-right">{fmt(row.stats.last7)}</td>
                    <td className="py-2 text-right">{fmt(row.stats.last30)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="clics-lecturas" className="mt-6 rounded-xl border border-gold/25 bg-noir-surface/50 p-5 sm:p-6">
        <h2 id="clics-lecturas" className="font-display text-xl text-gold-pale">
          Clics en las lecturas, por servicio
        </h2>
        <p className="mt-1 max-w-3xl font-ui text-sm leading-relaxed text-gold-pale/80">
          Para cada lectura: cuántas veces tocaron «Pedir» (se abrió el formulario), «Ver informe de ejemplo», «Ver ejemplo de la carta» y
          alguno de los botones de pago (Mercado Pago, código QR o PayPal), hayan completado el pago o no. «Pedidos pagados» son los pagos
          confirmados, sin contar las pruebas: la diferencia con «Tocó pagar» son las personas que no terminaron. No se cuentan tus propias
          pruebas. Empieza a contar desde que se publicó este cambio.
        </p>
        {readingRows.length === 0 ? (
          <p className="mt-3 font-ui text-sm text-gold-pale">Todavía no hay servicios de lecturas para mostrar.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left font-ui text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-gold-dim">
                  <th className="py-2 pr-4 font-medium">Servicio</th>
                  {(Object.keys(READING_CTA_KINDS) as ReadingCtaKind[]).map((kind) => (
                    <th key={kind} className="py-2 pr-4 text-right font-medium">
                      {READING_CTA_KINDS[kind]}
                    </th>
                  ))}
                  <th className="py-2 text-right font-medium">Pedidos pagados</th>
                </tr>
              </thead>
              <tbody>
                {readingRows.map((row) => (
                  <tr key={row.slug} className="border-t border-gold/15 align-top text-gold-pale">
                    <td className="py-2 pr-4">{row.name}</td>
                    {(Object.keys(READING_CTA_KINDS) as ReadingCtaKind[]).map((kind) => (
                      <td key={kind} className="py-2 pr-4 text-right">
                        {fmt(row.counts[kind].total)}
                        <span className="block text-xs text-gold-dim">7 días: {fmt(row.counts[kind].last7)}</span>
                      </td>
                    ))}
                    <td className="py-2 text-right">{fmt(row.paid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="clics-botones" className="mt-6 rounded-xl border border-gold/25 bg-noir-surface/50 p-5 sm:p-6">
        <h2 id="clics-botones" className="font-display text-xl text-gold-pale">
          Clics en los botones de la portada y los artículos
        </h2>
        <p className="mt-1 max-w-3xl font-ui text-sm leading-relaxed text-gold-pale/80">
          Cuántas veces tocaron «Quiero mi guía», «Recibir el newsletter gratis» y el resto de los botones que llevan a comprar o a
          suscribirse, con la fuente de cada visita (YouTube, Instagram, newsletter…). Empieza a contar desde que se publicó este cambio.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[28rem] text-left font-ui text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-gold-dim">
                <th className="py-2 pr-4 font-medium">Botón</th>
                <th className="py-2 pr-4 text-right font-medium">Total</th>
                <th className="py-2 pr-4 text-right font-medium">7 días</th>
                <th className="py-2 pr-4 text-right font-medium">30 días</th>
                <th className="py-2 font-medium">Por fuente (total)</th>
              </tr>
            </thead>
            <tbody>
              {ctaRows.map((row) => (
                <tr key={row.cta} className="border-t border-gold/15 align-top text-gold-pale">
                  <td className="py-2 pr-4">{row.label}</td>
                  <td className="py-2 pr-4 text-right">{fmt(row.stats.total)}</td>
                  <td className="py-2 pr-4 text-right">{fmt(row.stats.last7)}</td>
                  <td className="py-2 pr-4 text-right">{fmt(row.stats.last30)}</td>
                  <td className="py-2 text-gold-dim">
                    {row.bySource.length === 0
                      ? "—"
                      : row.bySource.map((s) => `${s.label}: ${fmt(s.stats.total)}`).join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
