import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma, safeQuery } from "@/lib/prisma";
import { GiftForm } from "@/components/admin/GiftForm";
import { GiftTestButton } from "@/components/admin/GiftTestButton";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { GiftSignupsTable, type GiftSignupRow } from "@/components/admin/GiftSignupsTable";
import { TrackedLinkMenu } from "@/components/admin/TrackedLinkMenu";
import { giftPath } from "@/lib/gift";
import { sourceLabel } from "@/lib/traffic-sources";

export const metadata = { title: "Editar regalo · Panel" };
export const dynamic = "force-dynamic";

const MAX_ROWS = 2000;

export default async function EditGiftPage({ params }: { params: { id: string } }) {
  const gift = await safeQuery(() => prisma.gift.findUnique({ where: { id: params.id } }));
  if (!gift) notFound();

  const session = await getServerSession(authOptions);
  const adminEmail = session?.user?.email ?? "";

  const signups = (await safeQuery(() => prisma.giftSignup.findMany({ where: { giftId: gift.id }, orderBy: { createdAt: "desc" }, take: MAX_ROWS }))) ?? [];
  const total = (await safeQuery(() => prisma.giftSignup.count({ where: { giftId: gift.id } }))) ?? signups.length;
  const byCampaign = (await safeQuery(() => prisma.giftSignup.groupBy({ by: ["source", "campaign"], where: { giftId: gift.id }, _count: { _all: true } }))) ?? [];

  const emails = signups.map((s) => s.email);
  const subs = emails.length
    ? (await safeQuery(() =>
        prisma.subscriber.findMany({ where: { email: { in: emails, mode: "insensitive" } }, select: { email: true, unsubscribedAt: true } })
      )) ?? []
    : [];
  const unsubBy = new Map(subs.map((s) => [s.email.toLowerCase(), s.unsubscribedAt]));

  const rows: GiftSignupRow[] = signups.map((s) => ({
    email: s.email,
    name: s.name ?? "",
    sourceLabel: sourceLabel(s.source || "directo"),
    campaign: s.campaign,
    createdAt: s.createdAt.toISOString(),
    requestCount: s.requestCount,
    sentAt: s.sentAt ? s.sentAt.toISOString() : null,
    unsubscribedAt: unsubBy.get(s.email.toLowerCase())?.toISOString() ?? null,
  }));
  const bajas = rows.filter((r) => r.unsubscribedAt).length;

  const summary = byCampaign
    .map((r) => ({ source: sourceLabel(r.source || "directo"), campaign: r.campaign, n: r._count._all }))
    .sort((a, b) => b.n - a.n);

  return (
    <div>
      <Link href="/admin/regalos" className="font-ui text-sm text-gold hover:underline">← Volver a los regalos</Link>
      <div className="mb-8 mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-gold-pale">{gift.title}</h1>
          <p className="mt-1 font-ui text-sm text-gold-dim">zodiacnoirweb.com{giftPath(gift.slug)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TrackedLinkMenu path={giftPath(gift.slug)} label="Copiar link con seguimiento" />
          <Link href={giftPath(gift.slug)} target="_blank" className="focus-ring rounded-full border border-gold/40 px-4 py-2 font-ui text-sm text-gold transition hover:bg-gold/10">
            Ver página
          </Link>
        </div>
      </div>

      <GiftTestButton
        giftId={gift.id}
        email={adminEmail}
        resendOk={Boolean(process.env.RESEND_API_KEY)}
        blobOk={Boolean(process.env.BLOB_READ_WRITE_TOKEN)}
      />

      <section aria-labelledby="captados" className="mb-10 rounded-2xl border-2 border-gold/40 bg-noir-surface2/40 p-5 sm:p-6">
        <h2 id="captados" className="font-display text-2xl text-gold-pale">
          Correos captados <span className="font-ui text-base text-gold-dim">({total}{bajas > 0 ? `, ${bajas} se dieron de baja` : ""})</span>
        </h2>
        <p className="mt-2 font-ui text-sm leading-relaxed text-gold-pale/85">
          Todos quedan también en tu lista de suscriptores (origen «Regalo gratis»). Aquí ves de qué red y campaña llegó cada uno.
        </p>

        {summary.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[20rem] text-left font-ui text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-gold-dim">
                  <th className="py-2 pr-4 font-medium">Red</th>
                  <th className="py-2 pr-4 font-medium">Campaña</th>
                  <th className="py-2 text-right font-medium">Correos</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((s) => (
                  <tr key={`${s.source}|${s.campaign}`} className="border-t border-gold/15 text-gold-pale">
                    <td className="py-2 pr-4">{s.source}</td>
                    <td className="py-2 pr-4">{s.campaign || "(sin campaña)"}</td>
                    <td className="py-2 text-right">{s.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6">
          <GiftSignupsTable rows={rows} giftSlug={gift.slug} truncated={total > rows.length} />
        </div>
      </section>

      <GiftForm
        giftId={gift.id}
        initial={{
          title: gift.title,
          subtitle: gift.subtitle,
          description: gift.description,
          slug: gift.slug,
          imageUrl: gift.imageUrl ?? "",
          fileUrl: gift.fileUrl,
          buttonText: gift.buttonText,
          published: gift.published,
        }}
      />
    </div>
  );
}
