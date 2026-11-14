import Link from "next/link";
import { HomeSubscribeForm } from "@/components/home/HomeSubscribeForm";
import { GUIA_POSTER, HOME_TEXTS, readingImage } from "@/lib/home-content";
import { formatUsd, type ReadingService } from "@/lib/lecturas";
import { formatUsdAmount } from "@/lib/pricing";
import type { ProductViewModel } from "@/lib/store-products";

// Bloques de la portada. No tienen lógica propia: reciben los datos ya preparados desde src/app/page.tsx.

export type HomeProduct = {
  slug: string;
  title: string;
  price: string;
  cover: string | null;
  alt: string;
  isNew: boolean;
};

/** Pasa un producto de la tienda a lo mínimo que necesita la portada. */
export function toHomeProduct(p: ProductViewModel): HomeProduct {
  const designs = p.designs.filter((d) => d.priceUsd && d.priceUsd > 0);
  let price = p.priceLabel || "";
  if (p.isCollection && designs.length > 0) {
    price = `Desde ${formatUsdAmount(Math.min(...designs.map((d) => d.priceUsd as number)))}`;
  } else if (p.priceUsd && p.priceUsd > 0) {
    price = formatUsdAmount(p.priceUsd);
  }
  const design = p.designs.find((d) => d.coverImage ?? d.heroImage);
  const cover = p.coverImage ?? p.heroImage ?? design?.coverImage ?? design?.heroImage ?? null;
  return {
    slug: p.slug,
    title: p.title,
    price,
    cover,
    alt: p.coverImageAlt || `Portada de ${p.title}`,
    isNew: p.isNew,
  };
}

// Estrellas del fondo de la portada (puntos blancos y mostaza).
const STARS = [
  "radial-gradient(1.5px 1.5px at 12% 22%, #fff 50%, transparent 51%)",
  "radial-gradient(1px 1px at 78% 18%, #fff 50%, transparent 51%)",
  "radial-gradient(1.5px 1.5px at 55% 72%, #E5A93C 50%, transparent 51%)",
  "radial-gradient(1px 1px at 30% 82%, #fff 50%, transparent 51%)",
  "radial-gradient(1px 1px at 92% 62%, #fff 50%, transparent 51%)",
  "radial-gradient(1px 1px at 42% 10%, #fff 50%, transparent 51%)",
  "radial-gradient(1.5px 1.5px at 8% 70%, #E5A93C 50%, transparent 51%)",
  "radial-gradient(1px 1px at 68% 90%, #fff 50%, transparent 51%)",
].join(", ");

function NewTag() {
  return (
    <span className="absolute left-0 top-0 z-10 rounded-full bg-gold px-2.5 py-1 font-ui text-[10px] font-bold uppercase tracking-wide text-noir-bg">
      Nuevo
    </span>
  );
}

/** Portada de libro con una leve inclinación, como si estuviera apoyado. */
function BookCover({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={`rounded-sm object-contain shadow-[0_18px_30px_-10px_rgba(0,0,0,0.55)] ${className}`}
    />
  );
}

export function HomeHero({ products, readingsEnabled }: { products: HomeProduct[]; readingsEnabled: boolean }) {
  const tiles = products.filter((p) => p.cover).slice(0, 3);
  return (
    <section className="site-band relative overflow-hidden px-5 pb-14 pt-12 sm:pt-16" style={{ backgroundImage: STARS }}>
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <p className="font-ui text-xs uppercase tracking-widest2 text-gold">{HOME_TEXTS.heroEyebrow}</p>
          <h1 className="mt-4 font-display text-4xl leading-tight text-gold-pale sm:text-5xl lg:text-6xl">
            {HOME_TEXTS.heroTitle}
          </h1>
          <p className="mx-auto mt-5 max-w-xl font-body text-xl leading-relaxed text-gold-pale/85">
            {HOME_TEXTS.heroSubtitle}
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/tienda"
              className="focus-ring rounded-full bg-gold px-8 py-3.5 text-center font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
            >
              Ver la tienda
            </Link>
            {readingsEnabled && (
              <a
                href="#lecturas"
                className="focus-ring rounded-full border border-gold/60 px-8 py-3 text-center font-ui text-sm font-medium uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10"
              >
                Pide tu lectura
              </a>
            )}
          </div>
        </div>

        {tiles.length > 0 && (
          <div className="mx-auto mt-12 grid max-w-3xl grid-cols-3 gap-4 sm:gap-8">
            {tiles.map((p) => (
              <Link key={p.slug} href={`/tienda/${p.slug}`} className="focus-ring group flex flex-col items-center text-center">
                <div className="relative flex h-44 w-full items-end justify-center sm:h-64">
                  {p.isNew && <NewTag />}
                  <BookCover
                    src={p.cover as string}
                    alt={p.alt}
                    className="max-h-full w-auto max-w-full transition duration-300 group-hover:-translate-y-1"
                  />
                </div>
                <span className="mt-4 font-ui text-xs font-medium leading-snug text-gold-pale sm:text-sm">{p.title}</span>
                {p.price && <span className="mt-1 font-ui text-xs text-gold sm:text-sm">{p.price}</span>}
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function FormatIcon({ children }: { children: React.ReactNode }) {
  return (
    <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </span>
  );
}

export function HomeFormatNote() {
  return (
    <section id="productos" className="scroll-mt-24 border-b border-gold/15 bg-noir-surface px-5 py-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-6 sm:flex-row sm:gap-10">
          <div className="flex items-center gap-4">
            <FormatIcon>
              <path d="M4 5a2 2 0 0 1 2-2h13v17H6a2 2 0 0 0-2 2V5z" />
              <path d="M8 7h7" />
            </FormatIcon>
            <div>
              <p className="font-ui text-sm font-bold text-gold-pale">{HOME_TEXTS.formatPhysicalTitle}</p>
              <p className="font-ui text-sm text-gold-dim">{HOME_TEXTS.formatPhysicalText}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <FormatIcon>
              <rect x="5" y="2.5" width="14" height="19" rx="2.5" />
              <path d="M11 18.5h2" />
            </FormatIcon>
            <div>
              <p className="font-ui text-sm font-bold text-gold-pale">{HOME_TEXTS.formatDigitalTitle}</p>
              <p className="font-ui text-sm text-gold-dim">{HOME_TEXTS.formatDigitalText}</p>
            </div>
          </div>
        </div>
        <Link
          href="/tienda"
          className="focus-ring self-start rounded-full border border-gold/60 px-6 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10 md:self-auto"
        >
          Ver todos los ebooks
        </Link>
      </div>
    </section>
  );
}

export function HomeStar({ product }: { product: HomeProduct }) {
  return (
    <section className="bg-noir-surface2/60 px-5 py-14">
      <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">{HOME_TEXTS.starEyebrow}</p>
          <h2 className="mt-2 font-display text-3xl leading-tight text-gold-pale sm:text-5xl">{product.title}</h2>
          <p className="mt-4 max-w-xl font-body text-xl leading-relaxed text-gold-pale/85">{HOME_TEXTS.starText}</p>
          <div className="mt-7 flex flex-wrap items-center gap-5">
            <Link
              href={`/tienda/${product.slug}`}
              className="focus-ring rounded-full bg-gold px-8 py-3.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
            >
              {HOME_TEXTS.starCta}
            </Link>
            {product.price && <span className="font-display text-3xl text-gold-pale">{product.price}</span>}
          </div>
          <p className="mt-3 font-ui text-xs text-gold-dim">{HOME_TEXTS.starNote}</p>
        </div>
        <div className="flex justify-center md:justify-end">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={GUIA_POSTER}
            alt={`Portada de ${product.title}`}
            className="w-full max-w-[17rem] rounded-xl shadow-[0_24px_40px_-14px_rgba(0,0,0,0.5)]"
          />
        </div>
      </div>
    </section>
  );
}

export function HomeBooks({ products }: { products: HomeProduct[] }) {
  const items = products.filter((p) => p.cover).slice(0, 3);
  if (items.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-5 py-16" aria-labelledby="home-libros">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-2">
        <h2 id="home-libros" className="font-display text-3xl text-gold-pale">
          {HOME_TEXTS.booksTitle}
        </h2>
        <span className="font-ui text-sm text-gold-dim">{HOME_TEXTS.booksNote}</span>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((p) => (
          <Link
            key={p.slug}
            href={`/tienda/${p.slug}`}
            className="focus-ring group relative flex flex-col overflow-hidden rounded-3xl border border-gold/20 bg-noir-surface p-6 transition hover:-translate-y-1 hover:border-gold/60"
          >
            {p.isNew && <NewTag />}
            <div className="relative flex h-60 items-end justify-center rounded-2xl bg-noir-surface2 px-4 pb-4 pt-6">
              <BookCover src={p.cover as string} alt={p.alt} className="max-h-full w-auto max-w-[60%]" />
              {/* Tablet con la versión digital */}
              <div aria-hidden="true" className="absolute bottom-4 right-4 w-20 rounded-lg border-4 border-[#1B2A4A] bg-[#1B2A4A] shadow-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.cover as string} alt="" className="aspect-[3/4] w-full rounded-sm object-cover" />
              </div>
            </div>
            <span className="mt-5 font-display text-xl leading-snug text-gold-pale group-hover:text-gold">{p.title}</span>
            {p.price && <span className="mt-1 font-ui text-sm text-gold-dim">{p.price}</span>}
          </Link>
        ))}
      </div>
    </section>
  );
}

export function HomeLecturas({ services }: { services: ReadingService[] }) {
  const items = services.slice(0, 3);
  if (items.length === 0) return null;
  return (
    <section id="lecturas" className="scroll-mt-24 bg-noir-surface2/50 px-5 py-16" aria-labelledby="home-lecturas">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">{HOME_TEXTS.lecturasEyebrow}</p>
            <h2 id="home-lecturas" className="mt-2 font-display text-3xl text-gold-pale sm:text-4xl">
              {HOME_TEXTS.lecturasTitle}
            </h2>
            <p className="mt-4 font-body text-xl leading-relaxed text-gold-pale/85">{HOME_TEXTS.lecturasText}</p>
          </div>
          <Link
            href="/lecturas"
            className="focus-ring rounded-full border border-gold/60 px-6 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10"
          >
            {HOME_TEXTS.lecturasLink}
          </Link>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((s) => {
            const img = s.coverImage || readingImage(s.key);
            return (
              <Link
                key={s.key}
                href={`/lecturas?servicio=${s.key}#pedido`}
                className="focus-ring group flex flex-col overflow-hidden rounded-3xl border border-gold/25 bg-noir-surface transition hover:-translate-y-1 hover:border-gold"
              >
                {img && (
                  <div className="h-36 overflow-hidden bg-noir-surface2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  </div>
                )}
                <div className="flex flex-1 flex-col p-6">
                  <span className="self-start rounded-full bg-gold/15 px-3 py-1 font-ui text-xs font-bold uppercase tracking-wide text-gold">
                    {formatUsd(s.priceUsd)}
                  </span>
                  <h3 className="mt-3 font-display text-2xl text-gold-pale">{s.name}</h3>
                  <p className="mt-2 font-body text-lg leading-relaxed text-gold-pale/80 [-webkit-box-orient:vertical] [-webkit-line-clamp:3] [display:-webkit-box] overflow-hidden">
                    {s.summary}
                  </p>
                  <span className="mt-auto pt-4 font-ui text-sm uppercase tracking-wide text-gold group-hover:text-gold-bright">
                    Ver detalle →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-2 font-ui text-sm text-gold-pale/85">
          {HOME_TEXTS.lecturasChecks.map((c) => (
            <li key={c}>
              <span aria-hidden="true" className="mr-1.5 text-gold">
                ✓
              </span>
              {c}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function HomeComunidad() {
  return (
    <section id="comunidad" className="site-band scroll-mt-24 px-5 py-16" style={{ backgroundImage: STARS }} aria-labelledby="home-comunidad">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-3xl">
          <span className="inline-block rounded-full border border-gold/60 px-3 py-1 font-ui text-xs uppercase tracking-widest2 text-gold">
            {HOME_TEXTS.memberChip}
          </span>
          <h2 id="home-comunidad" className="mt-4 font-display text-3xl leading-tight text-gold-pale sm:text-5xl">
            {HOME_TEXTS.comunidadTitle}
          </h2>
          <p className="mt-4 font-body text-xl leading-relaxed text-gold-pale/85">{HOME_TEXTS.comunidadText}</p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {[
            { n: "1", title: HOME_TEXTS.comunidadFeature1Title, text: HOME_TEXTS.comunidadFeature1Text },
            { n: "2", title: HOME_TEXTS.comunidadFeature2Title, text: HOME_TEXTS.comunidadFeature2Text },
          ].map((f) => (
            <div key={f.n} className="rounded-3xl border border-gold/30 bg-noir-surface/70 p-7">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gold font-ui text-sm font-bold text-noir-bg">
                {f.n}
              </span>
              <h3 className="mt-4 font-display text-xl leading-snug text-gold-pale">{f.title}</h3>
              <p className="mt-2 font-body text-lg leading-relaxed text-gold-pale/80">{f.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-5">
          <Link
            href="/membresia"
            className="focus-ring rounded-full bg-gold px-8 py-3.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
          >
            {HOME_TEXTS.comunidadCta}
          </Link>
          <span className="font-ui text-sm text-gold-dim">{HOME_TEXTS.comunidadNote}</span>
        </div>
      </div>
    </section>
  );
}

export function HomeJoin({ planPrice }: { planPrice: string | null }) {
  return (
    <section id="newsletter" className="scroll-mt-24 mx-auto max-w-6xl px-5 py-16" aria-labelledby="home-sumate">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">{HOME_TEXTS.joinEyebrow}</p>
        <h2 id="home-sumate" className="mt-2 font-display text-3xl text-gold-pale sm:text-4xl">
          {HOME_TEXTS.joinTitle}
        </h2>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col rounded-3xl border border-gold/25 bg-noir-surface p-8">
          <span className="self-start rounded-full bg-gold/15 px-3 py-1 font-ui text-xs font-bold uppercase tracking-wide text-gold">
            {HOME_TEXTS.newsletterChip}
          </span>
          <h3 className="mt-4 font-display text-2xl text-gold-pale">{HOME_TEXTS.newsletterTitle}</h3>
          <p className="mt-3 font-body text-lg leading-relaxed text-gold-pale/80">{HOME_TEXTS.newsletterText}</p>
          <div className="mt-6">
            <HomeSubscribeForm id="home-sumate-email" button={HOME_TEXTS.newsletterButton} />
          </div>
          <p className="mt-3 font-ui text-xs text-gold-dim">{HOME_TEXTS.newsletterNote}</p>
        </div>

        <div className="flex flex-col rounded-3xl border-2 border-gold bg-noir-surface p-8">
          <span className="self-start rounded-full bg-gold px-3 py-1 font-ui text-xs font-bold uppercase tracking-wide text-noir-bg">
            {HOME_TEXTS.memberChip}
          </span>
          <h3 className="mt-4 font-display text-2xl text-gold-pale">{HOME_TEXTS.memberTitle}</h3>
          <p className="mt-3 font-body text-lg leading-relaxed text-gold-pale/80">{HOME_TEXTS.memberText}</p>
          <ul className="mt-5 space-y-2 font-body text-lg text-gold-pale/90">
            {HOME_TEXTS.memberBullets.map((b) => (
              <li key={b} className="flex gap-3">
                <span aria-hidden="true" className="text-gold">
                  ✓
                </span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
          <div className="mt-auto flex flex-wrap items-center gap-5 pt-7">
            <Link
              href="/membresia"
              className="focus-ring rounded-full bg-gold px-8 py-3.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
            >
              {HOME_TEXTS.memberCta}
            </Link>
            {planPrice && <span className="font-display text-2xl text-gold-pale">{planPrice}</span>}
          </div>
        </div>
      </div>
    </section>
  );
}
