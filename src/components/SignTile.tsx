import Link from "next/link";
import type { Sign } from "@/data/signs";
import { constellations } from "@/data/constellations";

const SKY_BACKGROUND =
  "radial-gradient(120% 120% at 72% 12%, #2E4478 0%, #1B2A4A 55%, #101A33 100%)";

/**
 * Cielo de un signo: fondo azul tinta con su constelación real.
 * Es decorativo (aria-hidden); el texto accesible lo pone quien lo usa.
 */
export function SignSky({
  slug,
  className = "",
  centered = false,
}: {
  slug: string;
  className?: string;
  /** Para el cuadradito sin texto: baja la figura al centro (en la portada va arriba para dejar sitio al nombre). */
  centered?: boolean;
}) {
  const c = constellations[slug];
  return (
    <span
      aria-hidden="true"
      className={`relative block overflow-hidden ${className}`}
      style={{ background: SKY_BACKGROUND }}
    >
      {c && (
        <svg viewBox={centered ? "0 -8 100 100" : "0 0 100 100"} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
          {c.glows && (
            <defs>
              <radialGradient id={`glow-${slug}`}>
                <stop offset="0%" stopColor="#F3DDB0" stopOpacity={0.55} />
                <stop offset="100%" stopColor="#F3DDB0" stopOpacity={0} />
              </radialGradient>
            </defs>
          )}
          {c.glows?.map(([x, y, r], i) => (
            <circle key={`g${i}`} cx={x} cy={y} r={r * 2} fill={`url(#glow-${slug})`} />
          ))}
          {c.field.map(([x, y, r], i) => (
            <circle key={`f${i}`} cx={x} cy={y} r={r * 0.6} fill="#F6EFE4" opacity={0.5} />
          ))}
          {c.lines.map((line, i) => (
            <polyline
              key={`l${i}`}
              points={line.map(([x, y]) => `${x},${y}`).join(" ")}
              fill="none"
              stroke="#F6EFE4"
              strokeOpacity={0.6}
              strokeWidth={0.5}
              strokeLinejoin="round"
            />
          ))}
          {c.stars.map(([x, y, r], i) => (
            <g key={`s${i}`}>
              <circle cx={x} cy={y} r={r * 2.2} fill="#E5A93C" opacity={0.14} />
              <circle cx={x} cy={y} r={r} fill="#F3DDB0" />
            </g>
          ))}
        </svg>
      )}
    </span>
  );
}

/** Cuadrado de un signo para la portada: constelación, número, elemento, nombre y fechas. */
export function SignTile({ sign, index }: { sign: Sign; index: number }) {
  return (
    <Link
      href={`/signos/${sign.slug}`}
      aria-label={`${sign.name}, ${sign.dates}`}
      style={{ containerType: "inline-size" }}
      className="group relative block aspect-square overflow-hidden rounded-3xl ring-1 ring-white/10 shadow-[0_10px_24px_rgba(27,42,74,0.18)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_rgba(27,42,74,0.30)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5A93C]"
    >
      <SignSky slug={sign.slug} className="absolute inset-0 h-full w-full" />
      <span
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: "linear-gradient(180deg, rgba(16,26,51,0) 45%, rgba(16,26,51,0.88) 100%)" }}
      />
      <span className="absolute inset-0 flex flex-col justify-between p-3.5 sm:p-4">
        <span className="flex items-start justify-between">
          <span className="font-ui text-[11px] font-bold tracking-[0.14em] text-[#E5A93C]">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span className="font-ui text-[10px] uppercase tracking-[0.14em] text-[#D3D8E6]">{sign.element}</span>
        </span>
        <span className="flex flex-col gap-0.5">
          <span
            className="whitespace-nowrap font-ui font-bold uppercase tracking-[0.08em] text-[#F6EFE4]"
            style={{ fontSize: "clamp(11px, 7.2cqw, 15px)" }}
          >
            {sign.name}
          </span>
          <span className="whitespace-nowrap font-ui text-[#D3D8E6]" style={{ fontSize: "clamp(10px, 6.2cqw, 13px)" }}>
            {sign.dates}
          </span>
        </span>
      </span>
    </Link>
  );
}
