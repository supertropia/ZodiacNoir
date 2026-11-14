"use client";

import { useState } from "react";
import Link from "next/link";
import { CountdownTimer } from "@/components/CountdownTimer";
import { HomeSubscribeForm } from "@/components/home/HomeSubscribeForm";
import { HOME_TEXTS, type HomeEventItem } from "@/lib/home-content";

// Calendario astrológico de la portada: el próximo evento en grande (con foto y cuenta regresiva)
// y una tira con los siguientes para elegir. Las horas están en UTC, igual que en el resto del sitio.
export function HomeEvents({ events }: { events: HomeEventItem[] }) {
  const [index, setIndex] = useState(0);
  const ev = events[index] ?? events[0];
  if (!ev) return null;

  return (
    <div>
      <div className="grid items-start gap-8 md:grid-cols-[0.9fr_1.1fr] md:gap-12">
        <div>
          <div className="aspect-square w-full max-w-md overflow-hidden rounded-3xl border border-gold/25 bg-noir-surface2">
            {ev.img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ev.img} alt={`Imagen del evento: ${ev.title}`} className="h-full w-full object-cover" />
            ) : (
              <div aria-hidden="true" className="flex h-full w-full items-center justify-center text-6xl text-gold">
                ✦
              </div>
            )}
          </div>
          {ev.credit && <p className="mt-2 max-w-md font-ui text-[11px] leading-snug text-gold-dim">{ev.credit}</p>}
        </div>

        <div>
          <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">{HOME_TEXTS.calendarEyebrow}</p>
          <h2 className="mt-2 font-display text-3xl leading-tight text-gold-pale sm:text-4xl">{ev.title}</h2>
          <p className="mt-2 font-ui text-sm text-gold-dim">{ev.dateLabel}</p>
          <div className="mt-5">
            <CountdownTimer key={ev.utc} targetIso={ev.utc} />
          </div>
          <p className="mt-5 font-body text-lg leading-relaxed text-gold-pale/85">{ev.description}</p>

          <div className="mt-6 rounded-2xl border border-gold/25 bg-noir-surface p-5">
            <p className="font-ui text-sm font-medium text-gold-pale">{HOME_TEXTS.calendarFormLabel}</p>
            <div className="mt-3">
              <HomeSubscribeForm id="home-calendario-email" button={HOME_TEXTS.calendarFormButton} />
            </div>
            <p className="mt-3 font-ui text-xs leading-relaxed text-gold-dim">{HOME_TEXTS.calendarFormNote}</p>
          </div>
        </div>
      </div>

      <div className="mt-10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">{HOME_TEXTS.calendarListLabel}</p>
          <Link href="/efemerides" className="font-ui text-sm text-gold hover:text-gold-bright">
            Ver todas las efemérides →
          </Link>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-8">
          {events.map((e, i) => (
            <button
              key={e.utc}
              type="button"
              onClick={() => setIndex(i)}
              aria-pressed={i === index}
              className={`focus-ring flex flex-col items-center gap-1.5 rounded-xl border-2 bg-noir-surface p-1.5 text-center transition ${
                i === index ? "border-gold" : "border-transparent opacity-75 hover:opacity-100"
              }`}
            >
              {e.img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.img} alt="" className="aspect-square w-full rounded-lg object-cover" />
              ) : (
                <span aria-hidden="true" className="flex aspect-square w-full items-center justify-center text-2xl text-gold">
                  ✦
                </span>
              )}
              <span className="font-ui text-[11px] leading-tight text-gold-pale">{e.short}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
