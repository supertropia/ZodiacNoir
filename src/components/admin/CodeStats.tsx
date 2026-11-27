import { getCodeStats, NO_CHANNEL } from "@/lib/code-stats";
import { formatArgentinaDateTime } from "@/lib/lecturas";

const STATUS_TEXT: Record<string, { text: string; cls: string }> = {
  paid: { text: "Pagó", cls: "border-green-800/50 bg-green-900/20 text-green-300" },
  reserved: { text: "Inició el pago", cls: "border-gold/40 bg-gold/10 text-gold-pale" },
  released: { text: "No completó el pago", cls: "border-gold/20 text-gold-dim" },
};

const AVAILABILITY_TEXT: Record<string, string> = {
  active: "Funcionando",
  scheduled: "Programado",
  expired: "Vencido",
  off: "Apagado",
  exhausted: "Agotado",
};

/** Sección «Códigos de descuento» de Panel › Estadísticas: de qué red viene cada código y quién lo usó. */
export async function CodeStats() {
  const { rows, channels, failed } = await getCodeStats();

  return (
    <section id="codigos" className="mt-8 scroll-mt-6 rounded-xl border border-gold/25 bg-noir-surface/50 p-5 sm:p-6">
      <h2 className="font-display text-xl text-gold-pale">Códigos de descuento</h2>
      <p className="mt-1 max-w-3xl font-ui text-sm text-gold-dim">
        Para qué red social se creó cada código (lo que escribiste en su nota), cuántas personas lo usaron y quiénes son. «Pagó» es una
        compra confirmada; «Inició el pago» es alguien que escribió el código pero todavía no terminó de pagar.
      </p>

      {failed && (
        <p role="alert" className="mt-3 font-ui text-sm text-wine-bright">
          No se pudieron leer los códigos en este momento. Actualiza la página en unos minutos.
        </p>
      )}

      {!failed && rows.length === 0 && (
        <p className="mt-4 font-ui text-sm text-gold-dim">Todavía no creaste ningún código. Puedes crearlos en Panel › Códigos de descuento.</p>
      )}

      {channels.length > 0 && (
        <div className="mt-5">
          <h3 className="font-display text-lg text-gold-pale">Por red social o lugar</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[22rem] border-collapse font-ui text-sm">
              <thead>
                <tr className="border-b border-gold/20 text-left text-xs uppercase tracking-wide text-gold-dim">
                  <th scope="col" className="py-2 pr-3 font-medium">Red o lugar</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Códigos</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Compras con código</th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">Pagos iniciados sin terminar</th>
                </tr>
              </thead>
              <tbody>
                {channels.map((c) => (
                  <tr key={c.channel} className="border-b border-gold/10 last:border-0">
                    <td className={`py-2 pr-3 ${c.channel === NO_CHANNEL ? "text-gold-dim" : "text-gold-pale"}`}>{c.channel}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-gold-pale/90">{c.codes}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-gold">{c.paid}</td>
                    <td className="py-2 pl-3 text-right tabular-nums text-gold-pale/90">{c.started}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <div className="mt-6 space-y-4">
          <h3 className="font-display text-lg text-gold-pale">Cada código y quiénes lo usaron</h3>
          {rows.map((r) => (
            <div key={r.id} className="rounded-xl border border-gold/20 bg-noir-surface2/30 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-lg border border-dashed border-gold px-3 py-1 font-display text-lg tracking-[0.2em] text-gold-bright">{r.code}</span>
                <span className="font-ui text-base text-gold-pale">−{r.percent}%</span>
                <span
                  className={`rounded-full px-3 py-1 font-ui text-xs font-semibold ${
                    r.channel === NO_CHANNEL ? "border border-gold/20 text-gold-dim" : "bg-gold text-noir-bg"
                  }`}
                >
                  Para: {r.channel}
                </span>
                <span className="font-ui text-xs text-gold-dim">{AVAILABILITY_TEXT[r.availability]}</span>
                <span className="ml-auto font-ui text-sm text-gold">
                  {r.paid} {r.paid === 1 ? "compra" : "compras"} · {r.started} sin terminar
                </span>
              </div>

              {r.uses.length === 0 ? (
                <p className="mt-3 font-ui text-xs text-gold-dim">Todavía nadie usó este código.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[30rem] border-collapse font-ui text-xs">
                    <thead>
                      <tr className="border-b border-gold/20 text-left uppercase tracking-wide text-gold-dim">
                        <th scope="col" className="py-1.5 pr-3 font-medium">Cuándo</th>
                        <th scope="col" className="px-3 py-1.5 font-medium">Persona</th>
                        <th scope="col" className="px-3 py-1.5 font-medium">Qué compró</th>
                        <th scope="col" className="py-1.5 pl-3 font-medium">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.uses.slice(0, 50).map((u) => {
                        const st = STATUS_TEXT[u.status] ?? { text: u.status, cls: "border-gold/20 text-gold-dim" };
                        return (
                          <tr key={u.id} className="border-b border-gold/10 last:border-0 align-top text-gold-pale">
                            <td className="whitespace-nowrap py-1.5 pr-3">{formatArgentinaDateTime(u.when)}</td>
                            <td className="break-all px-3 py-1.5">{u.email}</td>
                            <td className="px-3 py-1.5">{u.item}</td>
                            <td className="py-1.5 pl-3">
                              <span className={`inline-block rounded-full border px-2 py-0.5 ${st.cls}`}>{st.text}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {r.uses.length > 50 && <p className="mt-1 font-ui text-xs text-gold-dim">Se muestran los últimos 50 de {r.uses.length}.</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="mt-5 max-w-3xl font-ui text-xs leading-relaxed text-gold-dim">
        El sitio no sabe en qué red social escribió el código cada persona: «Para: …» es lo que tú anotaste al crearlo. Para saber
        de dónde vino cada visita usa los links con seguimiento. Crea un código distinto para cada red y ponle la red en la nota.
      </p>
    </section>
  );
}
