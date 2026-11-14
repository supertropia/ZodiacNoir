"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HomeSubscribeForm } from "@/components/home/HomeSubscribeForm";
import { HOME_TEXTS, type HomeEventItem } from "@/lib/home-content";

// Estrellas del fondo (puntos blancos y mostaza).
const STARS = [
  "radial-gradient(1.5px 1.5px at 12% 22%, #fff 50%, transparent 51%)",
  "radial-gradient(1px 1px at 78% 18%, #fff 50%, transparent 51%)",
  "radial-gradient(1.5px 1.5px at 55% 72%, #E5A93C 50%, transparent 51%)",
  "radial-gradient(1px 1px at 30% 82%, #fff 50%, transparent 51%)",
  "radial-gradient(1px 1px at 92% 62%, #fff 50%, transparent 51%)",
  "radial-gradient(1px 1px at 42% 10%, #fff 50%, transparent 51%)",
  "radial-gradient(1.5px 1.5px at 8% 70%, #E5A93C 50%, transparent 51%)",
  "radial-gradient(1px 1px at 68% 90%, #fff 50%, transparent 51%)",
].join(", ");

function getParts(targetIso: string) {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) return null;
  return {
    d: Math.floor(diff / 86400000),
    h: Math.floor((diff / 3600000) % 24),
    m: Math.floor((diff / 60000) % 60),
    s: Math.floor((diff / 1000) % 60),
  };
}

// Cuenta regresiva en vivo hasta el momento exacto del evento.
function Countdown({ targetIso }: { targetIso: string }) {
  const [parts, setParts] = useState<ReturnType<typeof getParts>>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const tick = () => {
      setParts(getParts(targetIso));
      setReady(true);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  if (ready && !parts) return <p className="font-ui text-sm text-[#D3D8E6]">Este evento ya está en curso.</p>;

  const cells = [
    { label: "Días", value: parts?.d },
    { label: "Horas", value: parts?.h },
    { label: "Minutos", value: parts?.m },
    { label: "Segundos", value: parts?.s },
  ];
  return (
    <div className="grid w-full max-w-md grid-cols-4 gap-2 sm:gap-3">
      {cells.map((c) => (
        <div key={c.label} className="min-w-0 rounded-[18px] border border-[#E5A93C]/40 bg-white/10 px-1 py-3 text-center sm:py-3.5">
          <div className="font-ui text-2xl font-bold leading-none tabular-nums text-white sm:text-4xl">
            {c.value === undefined ? "--" : String(c.value).padStart(2, "0")}
          </div>
          <div className="mt-1.5 font-ui text-[10px] uppercase tracking-[0.1em] text-[#D3D8E6] sm:text-xs">{c.label}</div>
        </div>
      ))}
    </div>
  );
}

// Calendario astrológico de la portada: el próximo evento en grande (con foto y cuenta regresiva)
// y una tira con los siguientes para elegir. Las horas están en UTC, igual que en el resto del sitio.
export function HomeEvents({ events }: { events: HomeEventItem[] }) {
  const [index, setIndex] = useState(0);
  const ev = events[index] ?? events[0];
  if (!ev) return null;

  return (
    <div
      className="rounded-[36px] border border-[#E5A93C]/20 px-5 pb-8 pt-10 text-white sm:px-10 sm:pb-11 sm:pt-14"
      style={{ backgroundColor: "#1B2A4A", backgroundImage: STARS }}
    >
      <div className="flex flex-wrap items-center justify-center gap-10 lg:gap-14">
        <div className="relative h-[300px] w-[300px] max-w-full shrink-0 sm:h-[380px] sm:w-[380px]">
          <div
            aria-hidden="true"
            className="absolute inset-[8%] rounded-full"
            style={{ background: "radial-gradient(circle, rgba(217,105,74,0.33), transparent 68%)" }}
          />
          {ev.img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ev.img}
              alt={`Imagen del evento: ${ev.title}`}
              className="relative h-full w-full object-cover"
              style={{
                mixBlendMode: "screen",
                WebkitMaskImage: "radial-gradient(circle, #000 56%, transparent 70%)",
                maskImage: "radial-gradient(circle, #000 56%, transparent 70%)",
              }}
            />
          ) : (
            <div aria-hidden="true" className="relative flex h-full w-full items-center justify-center text-7xl text-[#E5A93C]">
              ✦
            </div>
          )}
          {ev.credit && (
            <span className="absolute inset-x-0 -bottom-6 text-center font-ui text-[11px] leading-snug text-[#D3D8E6]">
              {ev.credit}
            </span>
          )}
        </div>

        <div className="flex max-w-[560px] flex-1 basis-[320px] flex-col items-start gap-4 pt-6 sm:pt-0">
          <span className="font-ui text-xs font-bold uppercase tracking-[0.22em] text-[#E5A93C]">{HOME_TEXTS.calendarEyebrow}</span>
          <h2 className="font-display text-3xl leading-tight text-white sm:text-[44px] sm:leading-[1.1]">{ev.title}</h2>
          <p className="font-ui text-base text-[#D3D8E6]">{ev.dateLabel}</p>
          <Countdown key={ev.utc} targetIso={ev.utc} />
          <p className="font-body text-lg leading-relaxed text-[#D3D8E6]">{ev.description}</p>

          <div className="mt-1 flex w-full max-w-[520px] flex-col gap-2.5">
            <span className="font-ui text-[15px] font-bold text-white">{HOME_TEXTS.calendarFormLabel}</span>
            <HomeSubscribeForm id="home-calendario-email" button={HOME_TEXTS.calendarFormButton} variant="dark" />
            <span className="font-ui text-[13px] leading-relaxed text-[#D3D8E6]">{HOME_TEXTS.calendarFormNote}</span>
          </div>
        </div>
      </div>

      <div className="mt-10 border-t border-white/15 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-ui text-xs uppercase tracking-[0.18em] text-[#D3D8E6]">{HOME_TEXTS.calendarListLabel}</span>
          <Link href="/efemerides" className="font-ui text-sm text-[#E5A93C] hover:text-[#F0C05F]">
            Ver todas las efemérides →
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap gap-3.5">
          {events.map((e, i) => (
            <button
              key={e.utc}
              type="button"
              onClick={() => setIndex(i)}
              aria-pressed={i === index}
              className={`focus-ring flex items-center gap-2.5 rounded-full border-2 bg-white/[0.06] py-1.5 pl-1.5 pr-4 font-ui text-sm text-white transition ${
                i === index ? "border-[#E5A93C]" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              {e.img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.img} alt="" className="h-12 w-12 rounded-full object-cover" />
              ) : (
                <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-xl text-[#E5A93C]">
                  ✦
                </span>
              )}
              <span>{e.short}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
