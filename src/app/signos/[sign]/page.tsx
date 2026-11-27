import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Fragment } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import type { Article } from "@prisma/client";
import { getSign, type Sign } from "@/data/signs";
import { prisma, safeQuery } from "@/lib/prisma";
import { isArticleLive, livePublicationFilter, PUBLICATION_TIME_ZONE } from "@/lib/publication";
import { ArticleCard } from "@/components/ArticleCard";
import { pageMetadata } from "@/lib/page-seo";
import { hasActiveMembership } from "@/lib/membership";
import { ShareButtons } from "@/components/ShareButtons";
import { ListenButton } from "@/components/ListenButton";
import { ProductsCarousel } from "@/components/store/ProductsCarousel";
import { ArticlePaywall } from "@/components/ArticlePaywall";
import { ArticleTableOfContents } from "@/components/ArticleTableOfContents";
import { ArticleNewsletterCard, NewsletterPopup } from "@/components/ArticleNewsletter";
import { ArticleVideo } from "@/components/ArticleVideo";
import { parseYoutubeId, youtubeEmbedUrl, youtubeThumbnail } from "@/lib/youtube";
import { sanitizeArticleHtml, htmlToPlainText } from "@/lib/sanitize-html";
import { ensureHtmlContent } from "@/lib/legacy-content";
import { buildMemberPreview } from "@/lib/article-preview";
import { buildTableOfContents } from "@/lib/toc";
import { parseFaq, serializeJsonLd } from "@/lib/seo";
import { buildSignJsonLd } from "@/lib/sign-content";
import { NextStep } from "@/components/NextStep";
import { ArticleCodeBanner } from "@/components/ArticleCodeBanner";
import { resolveNextStepProduct } from "@/lib/next-step-product";
import { splitArticleBlocks } from "@/lib/article-split";

export const dynamic = "force-dynamic";

/**
 * Contenido ampliado del signo, solo si ya está publicado (y su fecha ya llegó).
 * Si no hay contenido, no está publicado o la base falla, devuelve null: se muestra la ficha simple de siempre.
 */
async function loadLiveContent(slug: string) {
  try {
    const row = await safeQuery(() => prisma.signContent.findUnique({ where: { slug } }));
    return row && isArticleLive(row) ? row : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: { sign: string } }): Promise<Metadata> {
  const sign = getSign(params.sign);
  if (!sign) return {};

  // Base: el SEO cargado en «Páginas y SEO» (si existe) o los textos de la ficha simple.
  const base = await pageMetadata(`signo-${sign.slug}`, {
    title: sign.name,
    description: sign.summary,
    alternates: { canonical: `/signos/${params.sign}` },
  });

  const content = await loadLiveContent(sign.slug);
  if (!content) return base;

  // Orden de prioridad: lo escrito en el editor del signo, luego «Páginas y SEO», luego el título y el copete.
  const pageSeoTitle = typeof base.title === "object" && base.title !== null;
  const pageSeoDescription = base.description !== sign.summary;
  const metaTitle = content.metaTitle
    ? { absolute: content.metaTitle }
    : pageSeoTitle
      ? base.title
      : content.title || base.title;
  const description =
    content.metaDescription || (pageSeoDescription ? base.description : content.excerpt || sign.summary) || sign.summary;
  const keywords = [content.focusKeyword, ...content.tags].filter((k): k is string => Boolean(k));
  const shownTitle = content.metaTitle || content.title || sign.name;
  const image = content.coverImage
    ? [{ url: content.coverImage, alt: content.coverImageAlt || content.title || sign.name }]
    : undefined;

  return {
    ...base,
    title: metaTitle,
    description,
    keywords: keywords.length > 0 ? keywords : base.keywords,
    openGraph: {
      title: shownTitle,
      description,
      type: "article",
      url: `/signos/${sign.slug}`,
      siteName: "Zodiac Noir",
      locale: "es_LA",
      publishedTime: (content.publishedAt ?? content.createdAt).toISOString(),
      modifiedTime: content.updatedAt.toISOString(),
      section: "Los doce signos",
      tags: content.tags.length > 0 ? content.tags : undefined,
      images: image,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: shownTitle,
      description,
      images: image,
    },
  };
}

export default async function SignPage({ params }: { params: { sign: string } }) {
  const sign = getSign(params.sign);
  if (!sign) notFound();

  const related = await safeQuery(() =>
    prisma.article.findMany({
      where: { ...livePublicationFilter(), sign: sign.name },
      orderBy: { publishedAt: "desc" },
    })
  );

  const content = await loadLiveContent(sign.slug);
  if (!content) return <SimpleSignPage sign={sign} related={related} />;

  const session = await getServerSession(authOptions);
  const email = session?.user?.email ?? null;
  const isMember = await hasActiveMembership(email);
  const isLocked = content.isPremium && !isMember;

  const siteUrl = process.env.NEXTAUTH_URL || "https://zodiacnoirweb.com";
  const url = `${siteUrl}/signos/${sign.slug}`;
  const pageTitle = content.title || sign.name;
  const excerpt = content.excerpt || sign.summary;

  const sanitizedHtml = sanitizeArticleHtml(ensureHtmlContent(content.content));
  // Le agregamos un id a cada subtítulo (H2) para armar el índice. Se calcula acá, no se guarda en la base de datos.
  const { headings, html: renderHtml } = buildTableOfContents(sanitizedHtml);
  // Quien no es miembro ve solo el comienzo (~10 %). El corte se hace aquí, en el servidor: el resto no se envía.
  const memberPreviewHtml = isLocked ? buildMemberPreview(sanitizedHtml) : "";
  const bodyText = htmlToPlainText(sanitizedHtml);
  const plainText = isLocked ? `${pageTitle}. ${excerpt}` : `${pageTitle}. ${bodyText}`;

  // Las preguntas frecuentes solo se muestran (y se declaran a Google) si el lector puede ver la página completa.
  const faq = isLocked ? [] : parseFaq(content.faq);
  const jsonLd = buildSignJsonLd({
    siteUrl,
    url,
    signName: sign.name,
    title: pageTitle,
    description: content.metaDescription || excerpt,
    image: content.coverImage,
    datePublished: content.publishedAt ?? content.createdAt,
    dateModified: content.updatedAt,
    keywords: [content.focusKeyword, ...content.tags].filter((k): k is string => Boolean(k)),
    wordCount: bodyText.split(/\s+/).filter(Boolean).length,
    isPremium: content.isPremium,
    faq,
  });

  const videoId = parseYoutubeId(content.videoUrl);

  const featured = content.featuredProductId
    ? await safeQuery(() => prisma.product.findUnique({ where: { id: content.featuredProductId as string } }))
    : null;
  const featuredProducts =
    featured && featured.published
      ? [featured]
      : await safeQuery(() =>
          prisma.product.findMany({
            // Los diseños no se muestran sueltos: se ven dentro de su colección.
            where: { published: true, parentId: null, isCollection: false },
            orderBy: { createdAt: "desc" },
            take: 8,
          })
        );

  // Bloque «Siguiente paso»: el producto destacado de la página o el que se elija en Admin › Bloque «Siguiente paso».
  const nextStepProduct = await resolveNextStepProduct(featured);
  const split = isLocked ? null : splitArticleBlocks(renderHtml);

  const date = new Date(content.publishedAt ?? content.createdAt).toLocaleDateString("es-AR", {
    timeZone: PUBLICATION_TIME_ZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <article className="mx-auto max-w-3xl px-5 py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <NewsletterPopup />

      <Link href="/signos" className="font-ui text-sm text-gold hover:text-gold-bright">
        ← Todos los signos
      </Link>

      <p className="mt-6 font-ui text-xs uppercase tracking-widest2 text-gold-dim">
        <span aria-hidden="true" className="mr-1.5 text-gold">{sign.glyph}</span>
        Los doce signos · {sign.dates}
      </p>
      {content.isPremium && (
        <p className="mt-3">
          <span className="inline-block rounded-full bg-gold px-3 py-1 font-ui text-xs font-semibold uppercase tracking-wide text-noir-bg">
            Artículo para miembros
          </span>
        </p>
      )}
      <h1 className="mt-3 font-display text-3xl leading-tight text-gold-pale sm:text-4xl">{pageTitle}</h1>
      <p className="mt-4 font-body text-xl leading-relaxed text-gold-pale/85">{excerpt}</p>

      {content.coverImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={content.coverImage}
          alt={content.coverImageAlt || pageTitle}
          className="mt-8 w-full rounded-2xl border border-gold/20 object-cover"
          style={{ objectPosition: `${content.coverImagePosX}% ${content.coverImagePosY}%` }}
        />
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-y border-gold/15 py-4">
        <div className="font-ui text-sm text-gold-pale/80">
          <p>
            Por <span className="text-gold">Zodiac Noir</span>
          </p>
          <p className="text-gold-dim">{date} · {content.readingTimeMin} min de lectura</p>
          {!isMember && (
            <Link
              href="/membresia"
              className="focus-ring mt-2 inline-block rounded-full bg-gold px-5 py-2 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
            >
              Súmate a la membresía
            </Link>
          )}
        </div>
        <ListenButton text={plainText} />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-gold/15 pb-6">
        <p className="font-ui text-sm text-gold-dim">Comparte esta página</p>
        <ShareButtons url={url} title={pageTitle} image={content.coverImage} />
      </div>

      <SignFacts sign={sign} />

      <ArticleTableOfContents headings={headings} locked={isLocked} />

      {videoId && !isLocked && (
        <>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: serializeJsonLd({
                "@context": "https://schema.org",
                "@type": "VideoObject",
                name: pageTitle,
                description: content.metaDescription || excerpt,
                thumbnailUrl: [youtubeThumbnail(videoId)],
                uploadDate: (content.publishedAt ?? content.createdAt).toISOString(),
                embedUrl: youtubeEmbedUrl(videoId),
              }),
            }}
          />
          <ArticleVideo videoId={videoId} title={pageTitle} />
        </>
      )}

      {isLocked ? (
        <>
          {memberPreviewHtml ? (
            <div
              className="prose-zodiac mt-10 font-body text-xl leading-relaxed text-gold-pale/90"
              dangerouslySetInnerHTML={{ __html: memberPreviewHtml }}
            />
          ) : (
            <p className="prose-zodiac mt-10 font-body text-xl leading-relaxed text-gold-pale/90">{excerpt}</p>
          )}
          <div id="paywall-cta">
            <ArticlePaywall isLoggedIn={Boolean(email)} />
          </div>
        </>
      ) : split ? (
        <>
          {split.segments.map((segment, index) => (
            <Fragment key={index}>
              <div
                className={`prose-zodiac font-body text-xl leading-relaxed text-gold-pale/90${index === 0 ? " mt-10" : ""}`}
                dangerouslySetInnerHTML={{ __html: segment }}
              />
              {split.blocks[index] === "mid" && <NextStep product={nextStepProduct} variant="mid" idSuffix="-medio" />}
              {split.blocks[index] === "code" && (
                <div className="[&:not(:empty)]:my-8">
                  <ArticleCodeBanner />
                </div>
              )}
            </Fragment>
          ))}
        </>
      ) : (
        <div
          className="prose-zodiac mt-10 font-body text-xl leading-relaxed text-gold-pale/90"
          dangerouslySetInnerHTML={{ __html: renderHtml }}
        />
      )}

      {faq.length > 0 && (
        <section aria-labelledby="faq-heading" className="mt-14 border-t border-gold/15 pt-10">
          <h2 id="faq-heading" className="font-display text-2xl text-gold-pale">
            Preguntas frecuentes
          </h2>
          <div className="mt-6 space-y-6">
            {faq.map((item) => (
              <div key={item.question}>
                <h3 className="font-display text-lg text-gold">{item.question}</h3>
                <p className="mt-2 font-body text-xl leading-relaxed text-gold-pale/90">{item.answer}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {!isLocked && <NextStep product={nextStepProduct} variant="end" />}

      {!isLocked && !split?.codeInside && <ArticleCodeBanner />}

      <ArticleNewsletterCard />

      {!isMember && !isLocked && (
        <section
          aria-labelledby="sign-membership-title"
          className="mt-8 rounded-3xl border-2 border-gold bg-gold/10 px-6 py-8 text-center sm:px-10"
        >
          <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Membresía Zodiac Noir</p>
          <h2 id="sign-membership-title" className="mt-2 font-display text-2xl text-gold-pale">
            Lee el cielo completo
          </h2>
          <p className="mx-auto mt-3 max-w-lg font-body text-lg leading-relaxed text-gold-pale/85">
            Artículos premium, efemérides completas y Newsletter cada Viernes en tu correo todo en un mismo lugar.
          </p>
          <Link
            href="/membresia"
            className="focus-ring mt-6 inline-block rounded-full bg-gold px-8 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
          >
            Conocer la membresía
          </Link>
        </section>
      )}

      {related.length > 0 && (
        <div className="mt-16">
          <h2 className="mb-6 font-display text-2xl text-gold-pale">Artículos sobre {sign.name}</h2>
          <div className="grid gap-6 sm:grid-cols-2">
            {related.map((a) => (
              <ArticleCard key={a.slug} article={a} />
            ))}
          </div>
        </div>
      )}

      {featuredProducts.length > 0 && (
        <div className="mt-16">
          <h2 className="mb-6 font-display text-2xl text-gold-pale">Completa tu lectura</h2>
          <ProductsCarousel products={featuredProducts} />
        </div>
      )}

      <div className="mt-12 flex flex-wrap gap-x-8 gap-y-3 font-ui text-sm">
        <Link href="/signos" className="text-gold hover:text-gold-bright">
          ← Todos los signos
        </Link>
        <Link href="/blog" className="text-gold hover:text-gold-bright">
          Ir al blog
        </Link>
      </div>
    </article>
  );
}

/** Las cuatro tarjetas de datos del signo (elemento, modalidad, regente y palabra clave). */
function SignFacts({ sign }: { sign: Sign }) {
  return (
    <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
      {[
        { label: "Elemento", value: sign.element },
        { label: "Modalidad", value: sign.modality },
        { label: "Regente", value: sign.ruler },
        { label: "Palabra clave", value: sign.keyword },
      ].map((item) => (
        <div key={item.label} className="rounded-xl border border-gold/15 bg-noir-surface/40 p-4 text-center">
          <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">{item.label}</p>
          <p className="mt-1 font-display text-lg text-gold-pale">{item.value}</p>
        </div>
      ))}
    </div>
  );
}

/** La ficha simple de siempre: se muestra mientras el signo no tiene contenido ampliado publicado. */
function SimpleSignPage({ sign, related }: { sign: Sign; related: Article[] }) {
  return (
    <section className="mx-auto max-w-4xl px-5 py-16">
      <Link href="/signos" className="font-ui text-sm text-gold hover:text-gold-bright">
        ← Todos los signos
      </Link>

      <div className="mt-6 flex items-center gap-4">
        <span className="font-display text-6xl text-gold">{sign.glyph}</span>
        <div>
          <h1 className="font-display text-4xl text-gold-pale">{sign.name}</h1>
          <p className="font-ui text-sm text-gold-dim">{sign.dates}</p>
        </div>
      </div>

      <SignFacts sign={sign} />

      <p className="mt-8 font-body text-xl leading-relaxed text-gold-pale/85">{sign.summary}</p>

      {related.length > 0 && (
        <div className="mt-16">
          <h2 className="mb-6 font-display text-2xl text-gold-pale">Artículos sobre {sign.name}</h2>
          <div className="grid gap-6 sm:grid-cols-2">
            {related.map((a) => (
              <ArticleCard key={a.slug} article={a} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
