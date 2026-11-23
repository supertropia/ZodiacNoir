import Link from "next/link";
import { prisma, safeQuery } from "@/lib/prisma";
import { TrackedLinkMenu } from "@/components/admin/TrackedLinkMenu";
import { giftPath } from "@/lib/gift";

export const metadata = { title: "Regalos gratis · Panel" };
export const dynamic = "force-dynamic";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export default async function AdminGiftsPage() {
  const gifts = await safeQuery(() => prisma.gift.findMany({ orderBy: { createdAt: "desc" } })) ?? [];
  const totals = await safeQuery(() => prisma.giftSignup.groupBy({ by: ["giftId"], _count: { _all: true } })) ?? [];
  const recent = await safeQuery(() =>
    prisma.giftSignup.groupBy({ by: ["giftId"], where: { createdAt: { gte: new Date(Date.now() - WEEK_MS) } }, _count: { _all: true } })
  ) ?? [];
  const totalBy = new Map(totals.map((r) => [r.giftId, r._count._all]));
  const recentBy = new Map(recent.map((r) => [r.giftId, r._count._all]));

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-gold-pale">Regalos gratis</h1>
          <p className="mb-8 mt-2 max-w-2xl font-body text-lg text-gold-pale/85">
            Cada regalo tiene su propia página para compartir en redes. Quien deja su nombre y su correo recibe el PDF por mail y queda en tu
            newsletter. Con el botón «Copiar link» eliges la red y la campaña, y después ves cuántos correos trajo cada una.
          </p>
        </div>
        <Link href="/admin/regalos/nuevo" className="focus-ring rounded-full bg-gold px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright">
          Nuevo regalo
        </Link>
      </div>

      {gifts.length === 0 ? (
        <p className="rounded-xl border border-gold/25 bg-noir-surface/40 px-5 py-6 font-ui text-sm text-gold-pale">
          Todavía no creaste ningún regalo. Pulsa «Nuevo regalo» para crear el primero.
        </p>
      ) : (
        <ul className="space-y-3">
          {gifts.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/15 bg-noir-surface/40 px-4 py-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg text-gold-pale">{g.title}</h2>
                  <span className={`rounded-full px-2.5 py-0.5 font-ui text-xs uppercase tracking-wide ${g.published ? "bg-gold/15 text-gold" : "bg-wine/20 text-wine-bright"}`}>
                    {g.published ? "Publicado" : "Sin publicar"}
                  </span>
                </div>
                <p className="mt-1 font-ui text-xs text-gold-dim">
                  zodiacnoirweb.com{giftPath(g.slug)} · {totalBy.get(g.id) ?? 0} correos captados ({recentBy.get(g.id) ?? 0} en los últimos 7 días)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <TrackedLinkMenu path={giftPath(g.slug)} />
                <Link href={giftPath(g.slug)} target="_blank" className="focus-ring rounded-full border border-gold/40 px-4 py-2 font-ui text-sm text-gold transition hover:bg-gold/10">
                  Ver página
                </Link>
                <Link href={`/admin/regalos/${g.id}`} className="focus-ring rounded-full border border-gold/40 px-4 py-2 font-ui text-sm text-gold transition hover:bg-gold/10">
                  Editar y ver captados
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
