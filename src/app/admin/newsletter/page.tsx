import { prisma } from "@/lib/prisma";
import { NewsletterComposer } from "@/components/admin/NewsletterComposer";
import { ResendSyncPanel } from "@/components/admin/ResendSyncPanel";
import { isResendConfigured, isResendWebhookConfigured } from "@/lib/resend-contacts";
import { SubscribersTable, type SubscriberRow } from "@/components/admin/SubscribersTable";
import { SampleLeadsTable, type SampleLeadRow } from "@/components/admin/SampleLeadsTable";
import { TrackedLinkMenu } from "@/components/admin/TrackedLinkMenu";
import { sourceLabel as trafficSourceLabel } from "@/lib/traffic-sources";

export const dynamic = "force-dynamic";

// Cómo se muestra cada origen de suscripción en el panel.
const SOURCE_LABELS: Record<string, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  recomendado: "Recomendado por otras personas (botón «Compartir» de /newsletter)",
  "web-portada": "Portada del sitio",
  "web-articulo": "Artículos del blog",
  "web-newsletter": "Página /newsletter (sin etiqueta)",
  "web-otra": "Otras páginas del sitio",
  "muestra-producto": "Muestra gratis de un producto",
  regalo: "Regalo gratis (página de captación)",
  "": "Anteriores a este registro",
};

function sourceLabel(source: string): string {
  // Primero los orígenes propios del sitio; después las redes (Facebook, TikTok…); si no, la etiqueta tal cual.
  return SOURCE_LABELS[source] ?? (trafficSourceLabel(source) !== source ? trafficSourceLabel(source) : `Etiqueta: ${source}`);
}

// Plan gratuito de Resend: 100 correos por día. Con más suscriptores hay que pasar al plan Pro.
const FREE_DAILY_LIMIT = 100;

// Cuántos suscriptores se cargan en la lista (los más recientes primero).
const LIST_LIMIT = 5000;

export default async function AdminNewsletterPage() {
  let active = 0;
  let unsubscribed = 0;
  let sources: { source: string; total: number; recent: number }[] = [];
  let rows: SubscriberRow[] = [];
  let sampleRows: SampleLeadRow[] = [];
  let sampleTotal = 0;
  try {
    [active, unsubscribed] = await Promise.all([
      prisma.subscriber.count({ where: { unsubscribedAt: null } }),
      prisma.subscriber.count({ where: { unsubscribedAt: { not: null } } }),
    ]);

    // Origen de los suscriptores activos: total y últimos 30 días.
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [byTotal, byRecent] = await Promise.all([
      prisma.subscriber.groupBy({ by: ["source"], where: { unsubscribedAt: null }, _count: { _all: true } }),
      prisma.subscriber.groupBy({
        by: ["source"],
        where: { unsubscribedAt: null, createdAt: { gte: since } },
        _count: { _all: true },
      }),
    ]);
    const recentBySource = new Map(byRecent.map((r) => [r.source ?? "", r._count._all]));
    sources = byTotal
      .map((r) => ({ source: r.source ?? "", total: r._count._all, recent: recentBySource.get(r.source ?? "") ?? 0 }))
      .sort((a, b) => b.total - a.total);

    const list = await prisma.subscriber.findMany({
      orderBy: { createdAt: "desc" },
      take: LIST_LIMIT,
      select: { email: true, createdAt: true, unsubscribedAt: true, source: true },
    });
    // Quién pidió alguna muestra gratis (interés en un producto), aunque se haya suscripto antes por otro lado.
    const interested = await prisma.sampleRequest.findMany({ select: { email: true }, distinct: ["email"] });
    const interestedEmails = new Set(interested.map((x) => x.email.toLowerCase()));
    // Quién pidió algún regalo o guía gratuita (páginas /regalo/…).
    const gifted = await prisma.giftSignup.findMany({ select: { email: true }, distinct: ["email"] });
    const giftedEmails = new Set(gifted.map((x) => x.email.toLowerCase()));
    rows = list.map((s) => ({
      email: s.email,
      kind:
        s.source === "muestra-producto" || interestedEmails.has(s.email.toLowerCase())
          ? "producto"
          : s.source === "regalo" || giftedEmails.has(s.email.toLowerCase())
            ? "regalo"
            : "newsletter",
      createdAt: s.createdAt.toISOString(),
      unsubscribedAt: s.unsubscribedAt ? s.unsubscribedAt.toISOString() : null,
      sourceLabel: sourceLabel(s.source ?? ""),
    }));

    // Correos captados por interés de productos (pedidos de muestra gratis), con su estado en el newsletter.
    sampleTotal = await prisma.sampleRequest.count();
    const requests = await prisma.sampleRequest.findMany({ orderBy: { createdAt: "desc" }, take: LIST_LIMIT });
    const subs = await prisma.subscriber.findMany({
      where: { email: { in: Array.from(new Set(requests.map((r) => r.email))) } },
      select: { email: true, unsubscribedAt: true },
    });
    const unsubByEmail = new Map(subs.map((x) => [x.email.toLowerCase(), x.unsubscribedAt]));
    const now = Date.now();
    sampleRows = requests.map((r) => {
      let followUpLabel = "Pendiente";
      if (r.followUpSentAt) followUpLabel = `Enviado el ${r.followUpSentAt.toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}`;
      else if (r.followUpSkipped === "baja") followUpLabel = "No se envió: se dio de baja";
      else if (r.followUpSkipped === "compro") followUpLabel = "No se envió: ya compró";
      else if (r.followUpSkipped === "vencido") followUpLabel = "No se envió: venció";
      else if (!r.sampleSentAt) followUpLabel = "Espera: la muestra no se envió";
      else if (r.followUpDueAt.getTime() > now) followUpLabel = `Programado para el ${r.followUpDueAt.toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}`;
      const unsub = unsubByEmail.get(r.email.toLowerCase()) ?? null;
      return {
        email: r.email,
        name: r.name ?? "",
        productTitle: r.productTitle,
        createdAt: r.createdAt.toISOString(),
        requestCount: r.requestCount,
        sampleSentAt: r.sampleSentAt ? r.sampleSentAt.toISOString() : null,
        followUpLabel,
        unsubscribedAt: unsub ? unsub.toISOString() : null,
      };
    });
  } catch {
    // si falla la base de datos, se muestra en cero
  }

  const activeRows = rows.filter((r) => !r.unsubscribedAt);
  const activeProduct = activeRows.filter((r) => r.kind === "producto").length;
  const activeGift = activeRows.filter((r) => r.kind === "regalo").length;
  const activeOnlyNewsletter = activeRows.length - activeProduct - activeGift;

  return (
    <div>
      <h1 className="mb-2 font-display text-3xl text-gold-pale">Newsletter</h1>
      <p className="mb-2 font-ui text-sm text-gold-dim">
        Suscriptores activos: <span className="text-gold">{active}</span> · Bajas: {unsubscribed}
      </p>
      <p className="mb-8 font-ui text-sm text-gold-dim">
        De los activos: <span className="text-gold">{activeOnlyNewsletter}</span> solo newsletter (gratis) ·{" "}
        <span className="text-gold">{activeProduct}</span> con interés en un producto (pidieron muestra) ·{" "}
        <span className="text-gold">{activeGift}</span> con interés en una guía gratuita (pidieron un regalo)
      </p>

      {active > FREE_DAILY_LIMIT - 10 && (
        <div role="note" className="mb-8 rounded-xl border border-gold/30 bg-gold/10 px-5 py-4 font-ui text-sm text-gold-pale">
          Ojo con el límite: el plan gratuito de Resend permite {FREE_DAILY_LIMIT} correos por día, y los correos de compras y
          contacto cuentan en el mismo límite. Con tantos suscriptores conviene pasar al plan Pro de Resend antes de enviar.
        </div>
      )}

      <section aria-labelledby="compartir-newsletter" className="mb-10 rounded-2xl border-2 border-gold/60 bg-gold/10 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Para conseguir suscriptores</p>
            <h2 id="compartir-newsletter" className="mt-1 font-display text-2xl text-gold-pale">
              Comparte el enlace para suscribirse al newsletter
            </h2>
            <p className="mt-2 font-ui text-sm leading-relaxed text-gold-pale/85">
              Toca el botón, elige la red donde lo vas a pegar (YouTube, Instagram, Facebook, TikTok, WhatsApp…) y el enlace se copia
              solo. Cada red tiene su propio enlace, así más abajo ves cuántos suscriptores llegó de cada una.
            </p>
            <p className="mt-2 font-ui text-xs text-gold-dim">
              Página pública a la que lleva: <span className="text-gold">zodiacnoirweb.com/newsletter</span>
            </p>
          </div>
          <TrackedLinkMenu path="/newsletter" label="Copiar enlace de suscripción" />
        </div>
      </section>

      <section aria-labelledby="origen-subs" className="mb-10 rounded-xl border border-gold/25 bg-noir-surface/40 p-5">
        <h2 id="origen-subs" className="font-display text-xl text-gold-pale">¿De dónde vienen tus suscriptores?</h2>
        <p className="mt-1 font-ui text-xs text-gold-dim">
          Solo cuentan los activos. Para que cada suscriptor quede asignado a su red, comparte siempre el enlace que copias
          con el botón de arriba.
        </p>
        {sources.length === 0 ? (
          <p className="mt-4 font-ui text-sm text-gold-pale">Todavía no hay suscriptores para mostrar.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[20rem] text-left font-ui text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-gold-dim">
                  <th className="py-2 pr-4 font-medium">Origen</th>
                  <th className="py-2 pr-4 text-right font-medium">Activos</th>
                  <th className="py-2 text-right font-medium">Últimos 30 días</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((s) => (
                  <tr key={s.source || "sin-dato"} className="border-t border-gold/15 text-gold-pale">
                    <td className="py-2 pr-4">{sourceLabel(s.source)}</td>
                    <td className="py-2 pr-4 text-right">{s.total}</td>
                    <td className="py-2 text-right">{s.recent}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ResendSyncPanel
        total={active + unsubscribed}
        apiKeyReady={isResendConfigured()}
        webhookReady={isResendWebhookConfigured()}
      />

      <SubscribersTable rows={rows} truncated={active + unsubscribed > rows.length} />

      <SampleLeadsTable rows={sampleRows} truncated={sampleTotal > sampleRows.length} />

      <NewsletterComposer active={active} />
    </div>
  );
}
