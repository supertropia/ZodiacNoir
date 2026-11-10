import { prisma } from "@/lib/prisma";
import { PageVisibilityControl } from "@/components/admin/PageVisibilityControl";
import { getPageState } from "@/lib/page-visibility";
import {
  PAGE_KEYS,
  PAGE_LABELS,
  PAGE_PATHS,
  dateToArLocalInput,
  formatArDateTime,
  type PageKey,
} from "@/lib/page-visibility-shared";

export const metadata = { title: "Visibilidad de páginas · Panel" };
export const dynamic = "force-dynamic";

function statusText(state: Awaited<ReturnType<typeof getPageState>>): { title: string; detail: string } {
  if (state.mode === "visible") {
    return { title: "Visible para todo el público", detail: "Cualquier persona puede verla ahora." };
  }
  if (state.mode === "hidden") {
    return { title: "Oculta", detail: "El público ve «Próximamente». Tú sí puedes ver la página completa." };
  }
  if (state.publishAt && state.live) {
    return {
      title: "Programada · ya se abrió",
      detail: `Se abrió el ${formatArDateTime(state.publishAt)} (hora de Buenos Aires). Hoy está visible para todo el público.`,
    };
  }
  return {
    title: "Programada",
    detail: state.publishAt
      ? `Se abrirá sola el ${formatArDateTime(state.publishAt)} (hora de Buenos Aires). Hasta entonces el público ve «Próximamente» con una cuenta regresiva.`
      : "Falta elegir la fecha y hora.",
  };
}

export default async function AdminVisibilidadPage() {
  const states = await Promise.all(PAGE_KEYS.map((key) => getPageState(key)));
  const waitlists = await Promise.all(
    PAGE_KEYS.map(async (key) => ({
      key,
      total: await prisma.pageWaitlist.count({ where: { pageKey: key } }),
      rows: await prisma.pageWaitlist.findMany({ where: { pageKey: key }, orderBy: { createdAt: "desc" }, take: 50 }),
    }))
  );
  const waitlistByKey = new Map<PageKey, (typeof waitlists)[number]>(waitlists.map((w) => [w.key, w]));

  return (
    <div className="space-y-12">
      <header>
        <h1 className="font-display text-3xl text-gold-pale">Visibilidad de páginas</h1>
        <p className="mt-2 max-w-2xl font-body text-lg text-gold-pale/80">
          Decide cuándo se ven las páginas del sitio: déjalas visibles, ocúltalas o programa una fecha y hora exactas
          para que se abran solas. Las horas son siempre de Buenos Aires. Cada vez que una página programada se abre,
          te llega un correo avisando que ya se publicó.
        </p>
        <p className="mt-2 max-w-2xl font-ui text-sm text-gold-dim">
          Mientras una página está cerrada, el público ve una pantalla «Próximamente» donde puede dejar su correo para
          reservas y consultas. Esos correos aparecen abajo y también te llegan por mail.
        </p>
      </header>

      {states.map((state) => {
        const status = statusText(state);
        const wl = waitlistByKey.get(state.key);
        return (
          <section
            key={state.key}
            className={`rounded-2xl border p-6 ${state.live ? "border-gold/40 bg-gold/5" : "border-gold/25 bg-noir-surface/50"}`}
          >
            <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">{PAGE_PATHS[state.key]}</p>
            <h2 className="mt-1 font-display text-2xl text-gold-pale">{PAGE_LABELS[state.key]}</h2>
            <p className="mt-3 font-ui text-sm font-medium text-gold">{status.title}</p>
            <p className="mt-1 max-w-2xl font-ui text-sm leading-relaxed text-gold-pale/80">{status.detail}</p>

            <PageVisibilityControl
              key={`${state.mode}-${state.publishAt?.toISOString() ?? ""}`}
              pageKey={state.key}
              pageLabel={PAGE_LABELS[state.key]}
              initialMode={state.mode}
              initialPublishAt={state.publishAt && !state.live ? dateToArLocalInput(state.publishAt) : ""}
            />

            <div className="mt-8 border-t border-gold/15 pt-5">
              <h3 className="font-display text-lg text-gold-pale">
                Correos dejados en «Próximamente» ({wl?.total ?? 0})
              </h3>
              {!wl || wl.rows.length === 0 ? (
                <p className="mt-2 font-ui text-sm text-gold-dim">Todavía nadie dejó su correo.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {wl.rows.map((r) => (
                    <li key={r.id} className="rounded-xl border border-gold/15 bg-noir-bg/40 p-4">
                      <p className="font-ui text-sm text-gold-pale">
                        <a href={`mailto:${r.email}`} className="text-gold underline">
                          {r.email}
                        </a>
                        <span className="ml-2 text-xs text-gold-dim">{formatArDateTime(r.createdAt)}</span>
                      </p>
                      {r.message && (
                        <p className="mt-1 whitespace-pre-line break-words font-body text-base text-gold-pale/85">{r.message}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {wl && wl.total > wl.rows.length && (
                <p className="mt-3 font-ui text-xs text-gold-dim">Se muestran los 50 más recientes.</p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
