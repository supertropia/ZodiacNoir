// Tarjeta de Microsoft Clarity para Admin › Estadísticas: accesos directos a los mapas de calor y las grabaciones,
// y un resumen de los últimos 3 días. Clarity no se puede incrustar en otra página, así que los mapas y las grabaciones
// se abren en su propio sitio. El resumen viene de la interfaz de exportación de Clarity (máximo 10 consultas por día),
// por eso se guarda en caché 6 horas.

const PROJECT_ID = process.env.NEXT_PUBLIC_CLARITY_ID;
const API_TOKEN = process.env.CLARITY_API_TOKEN;

type ClarityRow = Record<string, unknown>;
type ClarityMetric = { metricName?: string; information?: ClarityRow[] };

async function loadSummary(): Promise<{ metrics: ClarityMetric[] } | { error: string }> {
  try {
    const res = await fetch("https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=3", {
      headers: { Authorization: `Bearer ${API_TOKEN}`, "Content-Type": "application/json" },
      next: { revalidate: 21600 },
    });
    if (res.status === 429) return { error: "Clarity ya entregó hoy el máximo de consultas diarias. Vuelve mañana." };
    if (!res.ok) return { error: `Clarity respondió con el código ${res.status}. Revisa que la clave de acceso sea correcta.` };
    const data = (await res.json()) as unknown;
    return { metrics: Array.isArray(data) ? (data as ClarityMetric[]) : [] };
  } catch {
    return { error: "No se pudo consultar a Clarity en este momento." };
  }
}

const toNumber = (value: unknown): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
};

const NUMBER_FORMAT = new Intl.NumberFormat("es-AR");

const BUTTON =
  "focus-ring inline-flex min-h-[44px] items-center rounded-full border border-gold/50 px-5 py-2 font-ui text-sm uppercase tracking-wide text-gold-pale transition hover:bg-gold/10";

export async function ClarityInsights() {
  const base = PROJECT_ID ? `https://clarity.microsoft.com/projects/view/${PROJECT_ID}` : null;
  const summary = PROJECT_ID && API_TOKEN ? await loadSummary() : null;

  const traffic = summary && "metrics" in summary ? summary.metrics.find((m) => m.metricName === "Traffic") : undefined;
  const rows = traffic?.information ?? [];
  const total = rows.reduce((sum, r) => sum + toNumber(r.totalSessionCount), 0);
  const bots = rows.reduce((sum, r) => sum + toNumber(r.totalBotSessionCount), 0);
  const pagesPerSession = rows.length > 0 ? toNumber(rows[0].PagesPerSessionPercentage) : 0;

  return (
    <section id="clarity" className="mt-8 scroll-mt-6 rounded-xl border border-gold/25 bg-noir-surface/50 p-5 sm:p-6">
      <h2 className="font-display text-xl text-gold-pale">Cómo usa la gente la web (Clarity)</h2>
      <p className="mt-2 max-w-3xl font-body text-lg leading-relaxed text-gold-pale/80">
        Clarity muestra dónde toca la gente, hasta dónde baja en cada página y grabaciones de visitas reales. Los mapas de calor y las
        grabaciones se ven en el sitio de Clarity; aquí tienes los accesos y un resumen.
      </p>

      {!base ? (
        <p className="mt-4 rounded-lg border border-gold/25 bg-gold/5 px-4 py-3 font-ui text-sm text-gold-pale">
          Todavía falta conectar Clarity: crea el proyecto en clarity.microsoft.com y carga su identificador en Vercel como
          NEXT_PUBLIC_CLARITY_ID.
        </p>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href={`${base}/dashboard`} target="_blank" rel="noreferrer" className={BUTTON}>
              Resumen en Clarity
            </a>
            <a href={`${base}/heatmaps`} target="_blank" rel="noreferrer" className={BUTTON}>
              Mapas de calor
            </a>
            <a href={`${base}/impressions`} target="_blank" rel="noreferrer" className={BUTTON}>
              Grabaciones
            </a>
          </div>

          {!API_TOKEN ? (
            <p className="mt-4 font-ui text-sm text-gold-dim">
              Para ver aquí el resumen de los últimos 3 días, genera una clave en Clarity (Settings › Data Export) y cárgala en Vercel como
              CLARITY_API_TOKEN.
            </p>
          ) : summary && "error" in summary ? (
            <p className="mt-4 font-ui text-sm text-wine-bright">{summary.error}</p>
          ) : rows.length === 0 ? (
            <p className="mt-4 font-ui text-sm text-gold-dim">Clarity todavía no tiene visitas para mostrar. Puede tardar unas horas.</p>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-gold/20 bg-noir-bg/40 p-4">
                <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Sesiones (3 días)</p>
                <p className="mt-1 font-display text-3xl text-gold">{NUMBER_FORMAT.format(Math.max(total - bots, 0))}</p>
              </div>
              <div className="rounded-lg border border-gold/20 bg-noir-bg/40 p-4">
                <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Sesiones de robots</p>
                <p className="mt-1 font-display text-3xl text-gold">{NUMBER_FORMAT.format(bots)}</p>
              </div>
              <div className="rounded-lg border border-gold/20 bg-noir-bg/40 p-4">
                <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Páginas por sesión</p>
                <p className="mt-1 font-display text-3xl text-gold">{pagesPerSession > 0 ? pagesPerSession.toFixed(1).replace(".", ",") : "—"}</p>
              </div>
            </div>
          )}
          <p className="mt-4 font-ui text-xs text-gold-dim">
            Los datos de Clarity tardan unas horas en aparecer y el resumen se actualiza cada 6 horas.
          </p>
        </>
      )}
    </section>
  );
}
