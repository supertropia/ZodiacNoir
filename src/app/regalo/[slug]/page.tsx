import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma, safeQuery } from "@/lib/prisma";
import { GiftSignupForm } from "@/components/store/GiftSignupForm";
import { giftPath } from "@/lib/gift";

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXTAUTH_URL || "https://zodiacnoirweb.com";

async function findGift(slug: string) {
  return safeQuery(() => prisma.gift.findUnique({ where: { slug } }));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const gift = await findGift(params.slug);
  if (!gift || !gift.published) return { robots: { index: false, follow: false } };
  const description = gift.subtitle || gift.description.split(/\n\s*\n/)[0]?.slice(0, 200) || "Un regalo de Zodiac Noir.";
  const path = giftPath(gift.slug);
  return {
    title: { absolute: `${gift.title} · Zodiac Noir` },
    description,
    // Es una página para compartir en redes: no hace falta que aparezca en los buscadores.
    robots: { index: false, follow: false },
    alternates: { canonical: path },
    openGraph: {
      title: gift.title,
      description,
      url: `${SITE_URL}${path}`,
      siteName: "Zodiac Noir",
      type: "website",
      locale: "es_LA",
      images: gift.imageUrl ? [{ url: gift.imageUrl, alt: gift.title }] : undefined,
    },
  };
}

export default async function GiftPage({ params }: { params: { slug: string } }) {
  const gift = await findGift(params.slug);
  if (!gift) notFound();

  // Un regalo sin publicar solo lo ve la administración (para revisarlo antes de compartirlo).
  let preview = false;
  if (!gift.published) {
    const session = await getServerSession(authOptions);
    if (!isAdminEmail(session?.user?.email)) notFound();
    preview = true;
  }

  const paragraphs = gift.description.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  return (
    <div className="mx-auto max-w-2xl px-5 py-12 sm:py-20">
      {preview && (
        <p role="status" className="mb-6 rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-center font-ui text-sm text-gold-pale">
          Vista previa: este regalo todavía no está publicado. Solo tú lo ves.
        </p>
      )}
      <div className="rounded-3xl border border-gold/25 bg-noir-surface/50 p-6 sm:p-10">
        <p className="text-center font-ui text-xs uppercase tracking-widest2 text-gold-dim">Un regalo de Zodiac Noir</p>
        <h1 className="mx-auto mt-3 max-w-xl text-center font-display text-3xl text-gold-pale sm:text-4xl">{gift.title}</h1>
        {gift.subtitle && <p className="mx-auto mt-3 max-w-lg text-center font-body text-xl text-gold-pale/85">{gift.subtitle}</p>}

        {gift.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={gift.imageUrl} alt={gift.title} className="mx-auto mt-6 max-h-96 w-auto max-w-full rounded-2xl border border-gold/20" />
        )}

        {paragraphs.length > 0 && (
          <div className="mt-6 space-y-4 font-body text-lg leading-relaxed text-gold-pale/85">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        )}

        <div className="mx-auto mt-8 max-w-md">
          <GiftSignupForm slug={gift.slug} buttonText={gift.buttonText || "Quiero mi regalo"} />
        </div>
      </div>
    </div>
  );
}
