import { countryFlag, countryName, type CountryStat } from "@/lib/countries";

const NUMBER_FORMAT = new Intl.NumberFormat("es-AR");
const fmt = (n: number) => NUMBER_FORMAT.format(n);

const PREVIEW = 10;

/**
 * Lista de países con una barra, del que más visitas trae al que menos.
 * `metric` elige qué número manda en la barra: las vistas (páginas abiertas) o las entradas
 * (veces que alguien empezó su visita). Los países que no entran en los primeros 10 quedan en un
 * desplegable «Ver todos».
 */
export function CountryBars({
  countries,
  metric,
  empty,
}: {
  countries: CountryStat[];
  metric: "views" | "entries";
  empty: string;
}) {
  const sorted = [...countries].sort((a, b) => b[metric] - a[metric] || b.views - a.views);
  const total = sorted.reduce((sum, c) => sum + c[metric], 0);
  const max = Math.max(1, ...sorted.map((c) => c[metric]));

  if (sorted.length === 0 || total === 0) {
    return <p className="mt-3 font-ui text-sm text-gold-dim">{empty}</p>;
  }

  const row = (c: CountryStat) => (
    <li key={c.code} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 px-2 py-1.5 sm:grid-cols-[13rem_1fr_auto]">
      <span className="truncate font-ui text-sm text-gold-pale">
        <span aria-hidden="true" className="mr-2">
          {countryFlag(c.code)}
        </span>
        {countryName(c.code)}
      </span>
      <span className="h-2.5 overflow-hidden rounded-full bg-gold/15" aria-hidden="true">
        <span className="block h-full rounded-full bg-gold" style={{ width: `${Math.max(2, (c[metric] / max) * 100)}%` }} />
      </span>
      <span className="text-right font-ui text-sm tabular-nums text-gold">
        {fmt(c[metric])}
        <span className="ml-1.5 text-xs text-gold-dim">{Math.round((c[metric] / total) * 100)}%</span>
      </span>
    </li>
  );

  const first = sorted.slice(0, PREVIEW);
  const rest = sorted.slice(PREVIEW);

  return (
    <div className="mt-3">
      <ul className="space-y-1">{first.map(row)}</ul>
      {rest.length > 0 && (
        <details className="mt-2">
          <summary className="focus-ring inline-block cursor-pointer rounded-full border border-gold/50 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:bg-gold/10">
            Ver los {sorted.length} países
          </summary>
          <ul className="mt-2 space-y-1">{rest.map(row)}</ul>
        </details>
      )}
    </div>
  );
}
