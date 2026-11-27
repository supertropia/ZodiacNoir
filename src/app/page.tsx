import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { ArticleCard } from "@/components/ArticleCard";
import { SocialLinks } from "@/components/SocialLinks";
import { SignTile } from "@/components/SignTile";
import { HomeAnnouncementCard } from "@/components/HomeAnnouncementCard";
import { HomeEvents } from "@/components/home/HomeEvents";
import { HomeCursos } from "@/components/home/HomeCursos";
import {
  HomeBooks,
  HomeComunidad,
  HomeFormatNote,
  HomeHero,
  HomeJoin,
  HomeLecturas,
  HomeStar,
  toHomeProduct,
  type HomeProduct,
} from "@/components/home/HomeSections";
import { prisma, safeQuery } from "@/lib/prisma";
import { livePublicationFilter } from "@/lib/publication";
import { signs } from "@/data/signs";
import { loadReadingServices } from "@/lib/reading-services";
import { getReadingsEnabled } from "@/lib/site-settings";
import { isPageLive } from "@/lib/page-visibility";
import { getPublicHomeAnnouncement } from "@/lib/announcements";
import { loadStoreCatalog } from "@/lib/store-catalog";
import { loadActiveEvent } from "@/lib/campaign-event";
import { EventBanner } from "@/components/store/EventBanner";
import { formatPlanPrice } from "@/lib/plan-price";
import { HOME_TEXTS, buildHomeEvents, memberBullets, shortTitle } from "@/lib/home-content";
import { getMemberDiscounts } from "@/lib/member-discount";
import { signsConMuestra } from "@/lib/guia-muestra";
import { pageMetadata } from "@/lib/page-seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata("portada", {});
}

async function loadHomeProducts(): Promise<HomeProduct[]> {
  try {
    const catalog = await loadStoreCatalog(null);
    return catalog.products.map(toHomeProduct);
  } catch {
    return [];
  }
}

async function loadPlanPrice(): Promise<string | null> {
  try {
    const plans = await safeQuery(() => prisma.membershipPlan.findMany({ orderBy: { createdAt: "asc" } }));
    const plan = plans.find((p) => p.featured) ?? plans[0];
    return plan ? formatPlanPrice(plan) || null : null;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  const isAdmin = isAdminEmail(session?.user?.email);
  const articles = await safeQuery(() =>
    prisma.article.findMany({
      where: livePublicationFilter(),
      orderBy: { publishedAt: "desc" },
      take: 3,
      include: { featuredProduct: { select: { slug: true, title: true, published: true } } },
    })
  );
  // Último tránsito semanal publicado: si no hay ninguno, la sección no se muestra.
  const transit = await safeQuery(() =>
    prisma.article.findFirst({
      where: { ...livePublicationFilter(), category: "transitos-semanales" },
      orderBy: { publishedAt: "desc" },
    })
  );
  // Las lecturas y la comunidad solo se muestran en la portada cuando se publican desde el panel.
  const readingsEnabled = await getReadingsEnabled();
  const readingServices = readingsEnabled ? await loadReadingServices() : [];
  const communityLive = await isPageLive("comunidad");
  // Cursos nace oculto: el bloque solo aparece cuando se abre la página desde el panel.
  const cursosLive = await isPageLive("cursos");
  // La novedad (agendas en Amazon) solo se muestra cuando se activa desde el panel.
  const announcement = await getPublicHomeAnnouncement();

  const products = await loadHomeProducts();
  const planPrice = await loadPlanPrice();
  const events = buildHomeEvents(new Date(), 8);

  // Producto estrella: la Guía Astrológica 2027 (si todavía no está cargada en la tienda, el bloque no se muestra).
  const star = products.find((p) => /gu[ií]a/i.test(p.title) && /2027/.test(p.title)) ?? null;
  // La etiqueta «NUEVO» se muestra como máximo en 2 productos (los cargados más recientemente) y nunca en la guía estrella.
  const newSlugs = new Set(
    products
      .filter((p) => p.slug !== star?.slug && p.isNew)
      .slice(0, 2)
      .map((p) => p.slug)
  );
  const others = products.filter((p) => p.slug !== star?.slug).map((p) => ({ ...p, isNew: newSlugs.has(p.slug) }));

  // Beneficios de la membresía: solo se promete lo que hoy está disponible; lo demás dice «Próximamente».
  const discounts = await getMemberDiscounts(null);
  const bullets = memberBullets({
    communityLive,
    readingsLive: readingsEnabled,
    storeDiscountPct: discounts.offerStorePct,
    readingsDiscountPct: discounts.offerReadingsPct,
  });
  const giftSigns = await signsConMuestra();
  // Campaña encendida en el calendario (Admin › Calendario de campañas): si hay una, es lo primero que se ve.
  const event = await loadActiveEvent();

  return (
    <>
      {/* Aviso discreto de la novedad: lleva a la tarjeta que está más abajo */}
      {announcement && (
        <a
          href="#novedad-portada"
          className="focus-ring group block bg-gold px-5 py-2.5 text-center font-ui text-xs font-medium uppercase leading-snug tracking-wide text-noir-bg transition hover:bg-gold-bright sm:text-sm"
        >
          {announcement.pill || announcement.title} <span aria-hidden="true">→</span>
        </a>
      )}

      {/* Campaña activa: lo primero de la portada; lleva a la tienda */}
      {event && (
        <section className="mx-auto max-w-6xl px-5 pt-6" aria-label="Campaña activa">
          <EventBanner event={event} ctaHref="/tienda" ctaLabel="Entrar a la tienda" />
        </section>
      )}

      <HomeHero starSlug={star?.slug ?? null} />

      {/* Producto estrella: la guía, grande y primero */}
      {star && <HomeStar product={star} isAdmin={isAdmin} giftSigns={giftSigns} />}

      <HomeBooks products={others} />

      <HomeFormatNote />

      {/* Novedad de la portada (agendas en Amazon): solo visible cuando se activa desde el panel */}
      {announcement && (
        <section id="novedad-portada" className="mx-auto max-w-6xl scroll-mt-36 px-5 py-14 sm:scroll-mt-24">
          <HomeAnnouncementCard content={announcement} />
        </section>
      )}

      {/* Calendario astrológico */}
      {events.length > 0 && (
        <section id="calendario" className="mx-auto mt-20 max-w-[1232px] scroll-mt-24 px-4" aria-label="Calendario astrológico">
          <HomeEvents events={events} />
        </section>
      )}

      {/* Lecturas personalizadas: solo visibles cuando se publican desde el panel */}
      {readingsEnabled && <HomeLecturas services={readingServices} memberDiscount={discounts.offerReadingsPct > 0} />}

      {/* Comunidad: solo visible cuando se publica desde el panel */}
      {communityLive && <HomeComunidad />}

      {/* Cursos: solo visible cuando se abre desde el panel (Visibilidad) */}
      {cursosLive && <HomeCursos />}

      <HomeJoin planPrice={planPrice} bullets={bullets} giftSigns={giftSigns} />

      {/* Lo último del blog */}
      <section id="blog" className="mx-auto mt-20 max-w-[1232px] scroll-mt-24 px-4">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-display text-3xl text-gold-pale">{HOME_TEXTS.blogTitle}</h2>
          <Link href="/blog" className="font-ui text-sm text-gold hover:text-gold-bright">
            {HOME_TEXTS.blogLink}
          </Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((a) => {
            const related = a.featuredProduct && a.featuredProduct.published ? a.featuredProduct : star;
            const isGuide = !a.featuredProduct?.published && Boolean(star);
            return (
              <div key={a.slug} className="flex h-full flex-col gap-3">
                <div className="flex flex-1 flex-col [&>a]:flex-1">
                  <ArticleCard article={{ ...a, title: shortTitle(a.title) }} />
                </div>
                {related && (
                  <Link
                    href={`/tienda/${related.slug}`}
                    data-cta="blog-producto"
                    className="font-ui text-sm leading-snug text-gold hover:text-gold-bright"
                  >
                    {isGuide ? HOME_TEXTS.blogInviteGuide : `Relacionado: ${shortTitle(related.title, 48)}`} →
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Tránsitos de la semana: solo si hay uno publicado */}
      {transit && (
        <section className="mx-auto max-w-6xl px-5 py-14" aria-labelledby="home-transitos">
          <div className="mb-8 flex items-end justify-between">
            <div>
              <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Cada semana</p>
              <h2 id="home-transitos" className="mt-1 font-display text-2xl text-gold-pale">
                Tránsitos de la semana
              </h2>
            </div>
            <Link href="/blog?categoria=transitos-semanales" className="font-ui text-sm text-gold hover:text-gold-bright">
              Ver todos →
            </Link>
          </div>
          <div className="grid items-center gap-8 md:grid-cols-2">
            <ArticleCard article={transit} />
            <p className="font-body text-xl leading-relaxed text-gold-pale/85">
              Qué se mueve en el cielo esta semana y cómo se vive: lunaciones, aspectos y estaciones
              planetarias, explicados día por día.
            </p>
          </div>
        </section>
      )}

      {/* Signos */}
      <section id="signos" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16">
        <h2 className="mb-8 font-display text-2xl text-gold-pale">Los doce signos</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-6">
          {signs.map((s, i) => (
            <SignTile key={s.slug} sign={s} index={i} />
          ))}
        </div>
      </section>

      {/* Redes y canales: franja discreta, pensada para no competir con el contenido */}
      <section className="mx-auto max-w-6xl px-5 pb-10" aria-labelledby="home-redes">
        <div className="flex flex-col items-center gap-4 border-y border-gold/15 py-8 text-center">
          <div>
            <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Más Zodiac Noir</p>
            <h2 id="home-redes" className="mt-1.5 font-body text-lg text-gold-pale/85">
              Sigue la conversación en video, audio y redes.
            </h2>
          </div>
          <SocialLinks variant="strip" />
        </div>
      </section>
    </>
  );
}
