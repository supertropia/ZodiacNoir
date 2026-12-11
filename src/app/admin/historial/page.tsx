import Link from "next/link";
import { readHistory, type DaySummary } from "@/lib/daily-summary";
import { getSourceHistory } from "@/lib/source-history";
import { SourceHistoryChart } from "@/components/admin/SourceHistoryChart";

export const metadata = { title: "Historial de novedades · Panel" };
export const dynamic = "force-dynamic";

const RANGES = [
  { value: "7", label: "7 días", days: 7 },
  { value: "30", label: "30 días", days: 30 },
  { value: "90", label: "90 días", days: 90 },
  { value: "180", label: "6 meses", days: 180 },
] as const;

const fmt = (n: number) => n.toLocaleString("es-AR");

function dayTitle(day: string): string {
  return new Date(`${day}T12:00:00-03:00`).toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  });
}

function sales(day: DaySummary): number {
  return day.sales.cartOrders + day.sales.singlePurchases + day.sales.readings + day.sales.memberships;
}

export default async function HistorialPage({ searchParams }: { searchParams?: { rango?: string } }) {
  const range = RANGES.find((r) => r.value === searchParams?.rango) ?? RANGES[1];
  const [history, saved] = await Promise.all([getSourceHistory(range.days), readHistory(12)]);

  return (
    <div>
      <p className="font-ui text-sm">
        <Link href="/admin" className="text-gold-pale underline underline-offset-4 hover:text-gold">
          ← Volver al panel
        </Link>
      </p>
      <h1 className="mt-3 font-display text-3xl text-gold-pale">Historial de novedades</h1>
      <p className="mb-8 mt-2 max-w-2xl font-body text-lg text-gold-pale/85">
        De dónde llegaron las visitas, día por día, y el resumen de cada día que ya pasó. Todo queda guardado para que puedas volver a
        mirarlo cuando quieras.
      </p>

      <section aria-labelledby="historial-origen">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="historial-origen" className="font-display text-2xl text-gold-pale">
            Visitas por día y por origen
          </h2>
          <nav aria-label="Período" className="flex flex-wrap gap-2">
            {RANGES.map((r) => (
              <Link
                key={r.value}
                href={r.value === "30" ? "/admin/historial" : `/admin/historial?rango=${r.value}`}
                aria-current={r.value === range.value ? "page" : undefined}
                className={`focus-ring rounded-full border px-4 py-1.5 font-ui text-sm transition ${
                  r.value === range.value
                    ? "border-gold bg-gold/15 font-medium text-gold-pale"
                    : "border-gold/40 text-gold-pale hover:border-gold hover:bg-gold/10"
                }`}
              >
                {r.label}
              </Link>
            ))}
          </nav>
        </div>
        <p className="mb-3 mt-2 font-ui text-sm text-gold-dim">
          Cada barra es un día. Cuenta las veces que alguien entró al sitio, separadas por el origen del enlace o del sitio desde el que
          llegó. Total del período: <strong className="text-gold-pale">{fmt(history.total)}</strong>.
        </p>
        <SourceHistoryChart history={history} />
      </section>

      <section aria-labelledby="historial-dias" className="mt-12">
        <h2 id="historial-dias" className="font-display text-2xl text-gold-pale">
          Resumen de cada día
        </h2>
        <p className="mb-4 mt-2 font-ui text-sm text-gold-dim">
          Estos resúmenes se guardan desde hoy: cada noche, a las 0:00, se agrega el del día que terminó.
        </p>
        {saved.length === 0 ? (
          <p className="rounded-xl border border-gold/25 bg-gold/5 p-4 font-ui text-sm text-gold-pale/85">
            Todavía no hay días guardados. El primero aparece después de la próxima medianoche. Si quieres verlo ahora, abre «Novedades»
            y toca «Calcular ahora».
          </p>
        ) : (
          <ul className="space-y-3">
            {saved.map((day) => (
              <li key={day.day} className="rounded-xl border border-gold/20 bg-noir-surface/60 p-4">
                <p className="font-display text-lg capitalize text-gold-pale">{dayTitle(day.day)}</p>
                <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 font-ui text-sm text-gold-pale/85 sm:grid-cols-3">
                  <div>
                    <dt className="inline text-gold-dim">Visitas: </dt>
                    <dd className="inline">{fmt(day.visits.entries)}</dd>
                  </div>
                  <div>
                    <dt className="inline text-gold-dim">Páginas vistas: </dt>
                    <dd className="inline">{fmt(day.visits.total)}</dd>
                  </div>
                  <div>
                    <dt className="inline text-gold-dim">Ventas: </dt>
                    <dd className="inline">
                      {sales(day)}
                      {day.sales.totalUsd > 0 ? ` · USD ${fmt(day.sales.totalUsd)}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-gold-dim">Muestras gratis: </dt>
                    <dd className="inline">{day.samples.count}</dd>
                  </div>
                  <div>
                    <dt className="inline text-gold-dim">Regalos: </dt>
                    <dd className="inline">{day.gifts.count}</dd>
                  </div>
                  <div>
                    <dt className="inline text-gold-dim">Suscriptores: </dt>
                    <dd className="inline">
                      +{day.newsletter.newSubscribers} / −{day.newsletter.unsubscribes}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-gold-dim">Visitas a la tienda: </dt>
                    <dd className="inline">{day.store.storeViews}</dd>
                  </div>
                  <div>
                    <dt className="inline text-gold-dim">Clics en comprar: </dt>
                    <dd className="inline">{day.buyClicks.total}</dd>
                  </div>
                  <div>
                    <dt className="inline text-gold-dim">Usuarios nuevos: </dt>
                    <dd className="inline">{day.newUsers}</dd>
                  </div>
                </dl>
                {day.visits.topPages.length > 0 && (
                  <p className="mt-2 font-ui text-xs text-gold-dim">
                    Más vistas:{" "}
                    {day.visits.topPages
                      .slice(0, 3)
                      .map((page) => `${page.label} (${page.count})`)
                      .join(" · ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
