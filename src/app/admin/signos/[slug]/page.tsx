import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma, safeQuery } from "@/lib/prisma";
import { getSign } from "@/data/signs";
import { SignForm } from "@/components/admin/SignForm";
import { ensureHtmlContent } from "@/lib/legacy-content";
import { parseFaq } from "@/lib/seo";
import { EMPTY_SIGN_FORM, type SignFormValues } from "@/lib/sign-content";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const sign = getSign(params.slug);
  return { title: sign ? `${sign.name} · Signos · Panel` : "Signos · Panel" };
}

export default async function EditSignPage({ params }: { params: { slug: string } }) {
  const sign = getSign(params.slug);
  if (!sign) notFound();

  const row = await safeQuery(() => prisma.signContent.findUnique({ where: { slug: sign.slug } }));
  const products = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true },
  });

  const initial: SignFormValues = row
    ? {
        title: row.title ?? "",
        excerpt: row.excerpt,
        content: ensureHtmlContent(row.content),
        coverImage: row.coverImage ?? "",
        coverImagePosX: row.coverImagePosX,
        coverImagePosY: row.coverImagePosY,
        coverImageAlt: row.coverImageAlt ?? "",
        featuredProductId: row.featuredProductId ?? "",
        videoUrl: row.videoUrl ?? "",
        isPremium: row.isPremium,
        published: row.published,
        publishedAt: row.publishedAt ? row.publishedAt.toISOString() : "",
        metaTitle: row.metaTitle ?? "",
        metaDescription: row.metaDescription ?? "",
        focusKeyword: row.focusKeyword ?? "",
        tags: row.tags.join(", "),
        faq: parseFaq(row.faq),
      }
    : EMPTY_SIGN_FORM;

  return (
    <div>
      <Link href="/admin/signos" className="font-ui text-sm text-gold hover:text-gold-bright">
        ← Todos los signos
      </Link>
      <h1 className="mb-8 mt-3 font-display text-3xl text-gold-pale">
        <span className="mr-3 text-gold">{sign.glyph}</span>
        {sign.name}
      </h1>
      <SignForm
        key={sign.slug}
        slug={sign.slug}
        signName={sign.name}
        glyph={sign.glyph}
        initial={initial}
        hasSaved={Boolean(row)}
        products={products}
      />
    </div>
  );
}
