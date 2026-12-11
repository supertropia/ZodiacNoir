import type { SourceHistory } from "@/lib/source-history";
import { colorForSource } from "@/lib/source-history";

function shortDate(day: string): string {
  const [, month, date] = day.split("-");
  return `${date}/${month}`;
}

/**
 * Barras apiladas: una por día, y cada color es el origen de las visitas (TikTok negro, Instagram rosa, YouTube rojo,
 * lo desconocido en gris). Se dibuja en el servidor, sin librerías, sobre fondo claro para que el negro se vea.
 */
export function SourceHistoryChart({ history }: { history: SourceHistory }) {
  const { days, legend } = history;
  const W = 760;
  const H = 280;
  const padL = 44;
  const padR = 8;
  const padT = 14;
  const padB = 32;

  const rawMax = Math.max(0, ...days.map((d) => d.total));
  const max = Math.max(4, Math.ceil(rawMax / 4) * 4);
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const slot = plotW / Math.max(1, days.length);
  const barW = Math.max(2, slot * 0.72);
  const ticks = [0, 1, 2, 3, 4].map((i) => (max / 4) * i);
  const y = (value: number) => padT + plotH - (value / max) * plotH;
  const labelEvery = days.length > 60 ? 14 : days.length > 20 ? 7 : days.length > 10 ? 2 : 1;
  const stackOrder = legend.map((item) => item.key);

  return (
    <div className="rounded-2xl bg-[#FBF1DB] p-4 text-[#1B2A4A]">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Visitas por día y por origen entre el ${shortDate(days[0]?.day ?? "0-0-0")} y el ${shortDate(days[days.length - 1]?.day ?? "0-0-0")}`}
        className="h-auto w-full"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="#1B2A4A" strokeOpacity={0.15} strokeWidth={1} />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#1B2A4A" fillOpacity={0.7}>
              {Math.round(t)}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          const x = padL + i * slot + (slot - barW) / 2;
          let acc = 0;
          const detail = stackOrder
            .filter((key) => (d.bySource[key] ?? 0) > 0)
            .map((key) => `${legend.find((item) => item.key === key)?.label ?? key}: ${d.bySource[key]}`)
            .join(" · ");
          return (
            <g key={d.day}>
              <title>{`${shortDate(d.day)} — ${d.total} ${d.total === 1 ? "visita" : "visitas"}${detail ? ` (${detail})` : ""}`}</title>
              {stackOrder.map((key) => {
                const value = d.bySource[key] ?? 0;
                if (value <= 0) return null;
                const h = (value / max) * plotH;
                const top = y(acc + value);
                acc += value;
                return <rect key={key} x={x} y={top} width={barW} height={Math.max(h, 1)} fill={colorForSource(key)} />;
              })}
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 10} textAnchor="middle" fontSize={10} fill="#1B2A4A" fillOpacity={0.7}>
                  {shortDate(d.day)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {legend.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2" aria-label="Orígenes de las visitas">
          {legend.map((item) => (
            <li key={item.key} className="flex items-center gap-2 font-ui text-sm">
              <span aria-hidden="true" className="inline-block h-3.5 w-3.5 rounded-sm" style={{ background: item.color }} />
              {item.label} <span className="text-[#1B2A4A]/60">· {item.total.toLocaleString("es-AR")}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 font-ui text-sm text-[#1B2A4A]/70">Todavía no hay visitas registradas en este período.</p>
      )}
    </div>
  );
}
