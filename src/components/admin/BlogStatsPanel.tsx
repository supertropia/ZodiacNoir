"use client";

import Link from "next/link";
import { useState } from "react";
import { NoTrackToggle } from "@/components/admin/NoTrackToggle";
import { CountryBars } from "@/components/admin/CountryBars";
import { countryFlag, countryName } from "@/lib/countries";
import type { BlogTraffic } from "@/lib/blog-stats";

export type BlogStatsRow = {
  id: string;
  title: string;
  slug: string;
  total: number;
  last7: number;
  last30: number;
};

type RangeKey = "7" | "30" | "todo";

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "7", label: "7 días" },
  { key: "30", label: "30 días" },
  { key: "todo", label: "Todo" },
];

const NUMBER_FORMAT = new Intl.NumberFormat("es-AR");
const fmt = (n: number) => NUMBER_FORMAT.format(n);

function valueFor(row: BlogStatsRow, range: RangeKey): number {
  return range === "7" ? row.last7 : range === "30" ? row.last30 : row.total;
}

function shortDate(day: string): string {
  const [, month, date] = day.split("-");
  return `${date}/${month}`;
}

/** Barras de vistas por día. Se dibuja con SVG, sin librerías. */
function DailyChart({ data }: { data: { day: string; views: number }[] }) {
  const W = 720;
  const H = 210;
  const padL = 44;
  const padR = 8;
  const padT = 14;
  const padB = 28;
  const rawMax = Math.max(0, ...data.map((d) => d.views));
  const max = Math.max(4, Math.ceil(rawMax / 4) * 4);
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const slot = plotW / Math.max(1, data.length);
  const barW = Math.max(2, slot * 0.68);
  const ticks = [0, 1, 2, 3, 4].map((i) => (max / 4) * i);
  const y = (value: number) => padT + plotH - (value / max) * plotH;
  const total = data.reduce((sum, d) => sum + d.views, 0);
  const labelIdx = Array.from(new Set([0, Math.floor((data.length - 1) / 2), data.length - 1]));

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Gráfico de vistas de artículos por día: ${total} vistas entre el ${shortDate(data[0]?.day ?? "0-0-0")} y el ${shortDate(
        data[data.length - 1]?.day ?? "0-0-0"
      )}`}
      className="h-auto w-full"
    >
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} className="stroke-gold/20" strokeWidth={1} />
          <text x={padL - 8} y={y(t) + 4} textAnchor="end" className="fill-gold-dim font-ui" fontSize={11}>
            {t}
          </text>
        </g>
      ))}
      {data.map((d, i) => {
        const h = (d.views / max) * plotH;
        return (
          <rect
            key={d.day}
            x={padL + i * slot + (slot - barW) / 2}
            y={padT + plotH - h}
            width={barW}
            height={Math.max(h, d.views > 0 ? 1 : 0)}
            rx={1.5}
            className="fill-gold"
          >
            <title>{`${shortDate(d.day)}: ${d.views} ${d.views === 1 ? "vista" : "vistas"}`}</title>
          </rect>
        );
      })}
      {labelIdx.map((i) => (
        <text
          key={i}
          x={padL + i * slot + slot / 2}
          y={H - 8}
          textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}
          className="fill-gold-dim font-ui"
          fontSize={11}
        >
          {data[i] ? shortDate(data[i].day) : ""}
        </text>
      ))}
    </svg>
  );
}

/**
 * Estadísticas del blog entero, en un desplegable dentro de «Artículos».
 * Muestra TODOS los artículos publicados (también los que tienen pocas o ninguna vista),
 * ordenados del más leído al menos leído según el período elegido.
 */
export function BlogStatsPanel({
  rows,
  daily,
  todayViews,
  commentsTotal,
  noTrackOn,
  traffic,
}: {
  rows: BlogStatsRow[];
  daily: { day: string; views: number }[];
  todayViews: number;
  commentsTotal: number;
  noTrackOn: boolean;
  traffic: BlogTraffic;
}) {
  const [range, setRange] = useState<RangeKey>("30");
  const [showAll, setShowAll] = useState(false);

  const days = range === "7" ? 7 : range === "30" ? 30 : daily.length;
  const chartData = daily.slice(-days);
  const periodTotal = rows.reduce((sum, r) => sum + valueFor(r, range), 0);
  const withViews = rows.filter((r) => valueFor(r, range) > 0).length;

  const ranked = [...rows].sort((a, b) => valueFor(b, range) - valueFor(a, range) || b.total - a.total || a.title.localeCompare(b.title, "es"));
  const PREVIEW = 10;
  const visible = showAll ? ranked : ranked.slice(0, PREVIEW);
  const breakdown = traffic[range];
  const maxSource = Math.max(1, ...breakdown.sources.map((src) => src.views));

  const chip = (active: boolean) =>
    `focus-ring inline-flex items-center rounded-full border px-4 py-1.5 font-ui text-xs uppercase tracking-wide transition ${
      active ? "border-gold bg-gold text-noir-bg" : "border-gold/30 text-gold-pale hover:border-gold hover:bg-gold/10"
    }`;

  const rangeLabel = range === "7" ? "últimos 7 días" : range === "30" ? "últimos 30 días" : "desde siempre";

  return (
    <details className="group mb-8 rounded-xl border border-gold/20 bg-noir-surface/30">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex flex-wrap items-center gap-3">
          <span aria-hidden="true" className="text-gold transition-transform group-open:rotate-90">
            ▸
          </span>
          <span className="font-display text-xl text-gold-pale">Estadísticas del blog</span>
          <span className="rounded-full bg-gold/25 px-2.5 py-0.5 font-ui text-xs uppercase tracking-wide text-gold-bright">
            {fmt(rows.reduce((sum, r) => sum + r.last30, 0))} vistas en 30 días
          </span>
        </span>
        <span className="hidden font-ui text-xs text-gold-dim sm:block">Toca para ver todo el detalle</span>
      </summary>

      <div className="space-y-6 border-t border-gold/15 p-5">
        <nav aria-label="Período de las estadísticas del blog" className="flex flex-wrap gap-2">
          {RANGES.map((r) => (
            <button key={r.key} type="button" aria-pressed={range === r.key} onClick={() => setRange(r.key)} className={chip(range === r.key)}>
              {r.label}
            </button>
          ))}
        </nav>

        <section aria-label="Resumen del blog" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-gold/20 bg-noir-surface/50 p-4">
            <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Vistas de artículos</p>
            <p className="mt-1 font-display text-3xl text-gold">{fmt(periodTotal)}</p>
            <p className="font-ui text-xs text-gold-dim">{rangeLabel}</p>
          </div>
          <div className="rounded-xl border border-gold/20 bg-noir-surface/50 p-4">
            <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Hoy</p>
            <p className="mt-1 font-display text-3xl text-gold">{fmt(todayViews)}</p>
            <p className="font-ui text-xs text-gold-dim">vistas (día de Argentina)</p>
          </div>
          <div className="rounded-xl border border-gold/20 bg-noir-surface/50 p-4">
            <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Artículos con vistas</p>
            <p className="mt-1 font-display text-3xl text-gold">
              {fmt(withViews)}
              <span className="text-lg text-gold-dim"> de {fmt(rows.length)}</span>
            </p>
            <p className="font-ui text-xs text-gold-dim">publicados · {rangeLabel}</p>
          </div>
          <div className="rounded-xl border border-gold/20 bg-noir-surface/50 p-4">
            <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Comentarios</p>
            <p className="mt-1 font-display text-3xl text-gold">{fmt(commentsTotal)}</p>
            <p className="font-ui text-xs text-gold-dim">visibles en el blog</p>
          </div>
        </section>

        <section className="rounded-xl border border-gold/15 bg-noir-surface/40 p-4">
          <h3 className="font-display text-lg text-gold-pale">Vistas por día</h3>
          <p className="font-ui text-xs text-gold-dim">
            {range === "7" ? "Últimos 7 días" : range === "30" ? "Últimos 30 días" : `Últimos ${daily.length} días`} · día de Argentina
          </p>
          <div className="mt-3">
            <DailyChart data={chartData} />
          </div>
        </section>

        <section className="rounded-xl border border-gold/15 bg-noir-surface/40 p-4">
          <h3 className="font-display text-lg text-gold-pale">Todos los artículos, del más leído al menos leído</h3>
          <p className="font-ui text-xs text-gold-dim">Se ordenan por las vistas del período elegido ({rangeLabel}).</p>
          {rows.length === 0 ? (
            <p className="mt-3 font-ui text-sm text-gold-dim">Todavía no hay artículos publicados.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[40rem] border-collapse font-ui text-sm">
                <thead>
                  <tr className="border-b border-gold/20 text-left text-xs uppercase tracking-wide text-gold-dim">
                    <th scope="col" className="py-2 pr-3 font-medium">#</th>
                    <th scope="col" className="px-3 py-2 font-medium">Artículo</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Vistas del período</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Total histórico</th>
                    <th scope="col" className="px-3 py-2 font-medium">Fuente principal</th>
                    <th scope="col" className="py-2 pl-3 font-medium">País principal</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row, i) => (
                    <tr key={row.id} className="border-b border-gold/10 last:border-0">
                      <td className="py-2 pr-3 tabular-nums text-gold-dim">{i + 1}</td>
                      <td className="max-w-[22rem] px-3 py-2 text-gold-pale">
                        <Link href={`/blog/${row.slug}`} className="block truncate hover:text-gold" title={row.title}>
                          {row.title}
                        </Link>
                        <span className="block truncate text-xs text-gold-dim">/blog/{row.slug}</span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gold">{fmt(valueFor(row, range))}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-gold-pale/90">{fmt(row.total)}</td>
                      <td className="px-3 py-2 text-gold-pale/80">{breakdown.topByArticle[row.slug]?.source ?? "—"}</td>
                      <td className="py-2 pl-3 text-gold-pale/80">
                        {breakdown.topByArticle[row.slug]?.country ? (
                          <>
                            <span aria-hidden="true" className="mr-1.5">
                              {countryFlag(breakdown.topByArticle[row.slug]!.country!)}
                            </span>
                            {countryName(breakdown.topByArticle[row.slug]!.country!)}
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {ranked.length > PREVIEW && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="focus-ring mt-3 rounded-full border border-gold/50 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:bg-gold/10"
                >
                  {showAll ? "Ver menos" : `Ver los ${fmt(ranked.length)} artículos`}
                </button>
              )}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-gold/15 bg-noir-surface/40 p-4">
          <h3 className="font-display text-lg text-gold-pale">¿Desde dónde llegan al blog?</h3>
          <p className="font-ui text-xs text-gold-dim">
            {rangeLabel} · {fmt(breakdown.views)} vistas y {fmt(breakdown.entries)} entradas en las páginas del blog. Entrada = la persona
            empezó su visita al sitio en una página del blog.
          </p>
          {breakdown.sources.length === 0 ? (
            <p className="mt-3 font-ui text-sm text-gold-dim">Todavía no hay visitas al blog registradas en este período.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {breakdown.sources.map((src) => (
                <li key={src.key} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 px-2 py-1.5 sm:grid-cols-[13rem_1fr_auto]">
                  <span className="truncate font-ui text-sm text-gold-pale">{src.label}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-gold/15" aria-hidden="true">
                    <span className="block h-full rounded-full bg-gold" style={{ width: `${Math.max(2, (src.views / maxSource) * 100)}%` }} />
                  </span>
                  <span className="text-right font-ui text-sm tabular-nums text-gold">
                    {fmt(src.views)}
                    <span className="ml-1.5 text-xs text-gold-dim">
                      {breakdown.views > 0 ? `${Math.round((src.views / breakdown.views) * 100)}%` : ""} · {fmt(src.entries)} ent.
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-gold/15 bg-noir-surface/40 p-4">
          <h3 className="font-display text-lg text-gold-pale">¿De qué país llegan?</h3>
          <p className="font-ui text-xs text-gold-dim">
            Vistas de las páginas del blog por país · {rangeLabel}. El país se empezó a registrar con esta actualización: las visitas
            anteriores no tienen país.
          </p>
          <CountryBars countries={breakdown.countries} metric="views" empty="Todavía no hay visitas al blog con país registrado en este período." />
        </section>

        <NoTrackToggle initialOn={noTrackOn} />

        <p className="font-ui text-xs leading-relaxed text-gold-dim">
          No se guarda ninguna dirección IP ni dato personal: solo cuántas veces se abrió cada página, de qué fuente llegó la visita y
          de qué país (el código de 2 letras). Por eso se ve cuántas personas llegan desde cada lugar, pero no quién es cada una.
          No se cuentan tus visitas como administradora, ni robots, ni los navegadores marcados como «no contar». Un artículo cuenta
          una vez por pestaña, así que recargar no suma. Las vistas de arriba y las fuentes y países salen de dos contadores
          distintos, así que pueden diferir un poco.
        </p>
      </div>
    </details>
  );
}
