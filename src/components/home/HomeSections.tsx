import Link from "next/link";
import { GuiaAdelanto } from "@/components/home/GuiaAdelanto";
import { HomeSubscribeForm } from "@/components/home/HomeSubscribeForm";
import { GUIA_POSTER, HOME_TEXTS, readingImage } from "@/lib/home-content";
import { formatUsd, type ReadingService } from "@/lib/lecturas";
import { formatUsdAmount } from "@/lib/pricing";
import type { ProductViewModel } from "@/lib/store-products";

// Bloques de la portada. No tienen lógica propia: reciben los datos ya preparados desde src/app/page.tsx.
// Las tarjetas oscuras y las de color usan colores fijos de la paleta (se ven igual en modo claro y oscuro).

// Texto de la tarjeta «Qué es» del newsletter (portada).
const NEWSLETTER_RECIBES = [
  {
    title: "El cielo de la semana",
    text: "Los tránsitos y aspectos importantes, explicados en lenguaje sencillo, con sugerencias concretas para atravesarlos.",
  },
  {
    title: "El mundo en el espejo",
    text: "Tres hechos importantes de esa misma semana, verificados y con las fuentes enlazadas. Se leen astrológicamente, sin tomar partido, para dar sentido a lo que se ve en las noticias.",
  },
  {
    title: "Un ritual de arteterapia de 20 minutos",
    text: "Una práctica para hacer sola, con papel y lápiz, en el journal.",
  },
  {
    title: "Lo que viene",
    text: "Los próximos eventos astrológicos, qué significan y cómo aprovecharlos, con una pregunta para escribir.",
  },
  { title: "Recursos y novedades", text: "Artículos, videos y los productos de Zodiac Noir, sin presión." },
  { title: "Una puerta abierta", text: "Se puede responder al correo y llega a una persona real." },
];

const NEWSLETTER_POR_QUE = [
  {
    title: "Entiende lo que está viviendo",
    text: "Mucha gente siente que la semana «pesa» sin saber por qué. El newsletter le pone nombre y le da una forma de atravesarlo.",
  },
  {
    title: "Se lleva una práctica, no solo información",
    text: "Cada edición deja algo para hacer (el ritual) y algo para escribir (las preguntas del journal). Eso lo distingue de un horóscopo que se lee y se olvida.",
  },
  {
    title: "Encuentra sentido a las noticias sin ruido",
    text: "Los hechos del mundo se leen con calma y sin bando. Eso es poco común.",
  },
];

export type HomeProduct = {
  slug: string;
  title: string;
  price: string;
  cover: string | null;
  alt: string;
  isNew: boolean;
  testimonials: { name: string; text: string; stars: number }[];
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
    testimonials: (p.testimonials ?? [])
      .filter((t) => t && typeof t.text === "string" && t.text.trim().length > 0)
      .map((t) => ({ name: String(t.name ?? "").trim(), text: t.text.trim(), stars: Number(t.stars) || 0 })),
  };
}

// Estrellas del fondo (puntos blancos y mostaza).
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

const GLOW = "radial-gradient(circle at 50% 40%, rgba(255,255,255,0.26), rgba(255,255,255,0) 62%)";
const TILE_COLORS = [
  `${GLOW}, linear-gradient(160deg, #D9694A, #7A2E1A)`,
  `${GLOW}, linear-gradient(160deg, #E5A93C, #8A5A0C)`,
  `${GLOW}, linear-gradient(160deg, #3B5C94, #1B2A4A)`,
];

function NewTag() {
  return (
    <span className="absolute left-4 top-4 z-10 rounded-full bg-[#D9694A] px-3 py-1 font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-[#101A33]">
      Nuevo
    </span>
  );
}

/** Libro inclinado, con lomo y canto de páginas, como si estuviera apoyado. */
function TiltBook({ src, alt, height }: { src: string; alt: string; height: number }) {
  return (
    <div
      className="relative inline-block shrink-0"
      style={{
        height,
        transform: "perspective(1100px) rotateY(-17deg) rotateX(2deg)",
        filter: "drop-shadow(0 30px 28px rgba(0,0,0,0.55))",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        style={{
          height: "100%",
          width: "auto",
          display: "block",
          borderRadius: "2px 5px 5px 2px",
          boxShadow: "5px 0 0 #efe8d8, 8px 1px 0 #cfc6b0, 11px 3px 0 #b9af97",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-0 top-0 w-[8%] rounded-l-sm"
        style={{ background: "linear-gradient(90deg, rgba(0,0,0,0.42), rgba(255,255,255,0.2) 45%, rgba(0,0,0,0))" }}
      />
    </div>
  );
}

function Caption({ title, price, dark }: { title: string; price: string; dark?: boolean }) {
  const color = dark ? "text-[#F6EFE4]" : "text-gold-pale";
  return (
    <div className="flex items-baseline justify-between gap-3 px-1.5">
      <span className={`font-ui text-base leading-snug ${color}`}>{title}</span>
      {price && <span className={`whitespace-nowrap font-ui text-base font-bold ${color}`}>{price}</span>}
    </div>
  );
}

export function HomeHero({ starSlug }: { starSlug: string | null }) {
  return (
    <section
      className="px-4 pb-16 pt-14 text-white sm:pb-20 sm:pt-[72px]"
      style={{ backgroundColor: "#1B2A4A", backgroundImage: STARS }}
    >
      <div className="mx-auto max-w-[1232px]">
        <div className="mx-auto flex max-w-[860px] flex-col items-center gap-[18px] text-center">
          <span className="font-ui text-xs font-bold uppercase tracking-[0.24em] text-[#E5A93C]">{HOME_TEXTS.heroEyebrow}</span>
          <h1 className="font-display text-5xl leading-[1.04] text-white sm:text-6xl lg:text-[68px]">{HOME_TEXTS.heroTitle}</h1>
          <p className="max-w-[660px] font-body text-xl leading-relaxed text-[#D3D8E6]">{HOME_TEXTS.heroSubtitle}</p>
          <div className="mt-2 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:gap-4">
            <a
              href={starSlug ? "#guia" : "/tienda"}
              data-cta="hero-guia"
              className="focus-ring inline-block rounded-full bg-[#D9694A] px-[30px] py-[15px] text-center font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#101A33] transition hover:bg-[#E8805F]"
            >
              {starSlug ? HOME_TEXTS.heroCtaPrimary : HOME_TEXTS.heroCtaPrimaryNoGuide}
            </a>
            <a
              href="#newsletter"
              data-cta="hero-newsletter"
              className="focus-ring inline-block rounded-full border border-white/60 px-[30px] py-[15px] text-center font-ui text-sm font-bold uppercase tracking-[0.08em] text-white transition hover:bg-white/10"
            >
              {HOME_TEXTS.heroCtaSecondary}
            </a>
          </div>
          <a
            href="#que-es-el-newsletter"
            data-cta="hero-que-es-newsletter"
            className="focus-ring font-ui text-sm text-white underline decoration-white/50 underline-offset-4 transition hover:decoration-white"
          >
            {HOME_TEXTS.heroNewsletterLink}
          </a>
        </div>
      </div>
    </section>
  );
}

function FormatIcon({ children }: { children: React.ReactNode }) {
  return (
    <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F3DDB0]">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#6B4300" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </span>
  );
}

export function HomeFormatNote() {
  return (
    <section id="productos" className="mt-12 scroll-mt-24 px-4">
      <div className="mx-auto flex max-w-[1232px] flex-wrap items-center justify-between gap-7 rounded-[28px] border border-noir-line bg-noir-surface px-6 py-6 sm:px-8">
        <div className="flex flex-[1_1_320px] items-start gap-3.5">
          <FormatIcon>
            <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" />
            <path d="M19 17H6a2 2 0 0 0-2 2" />
          </FormatIcon>
          <div>
            <p className="font-ui text-base font-bold text-gold-pale">{HOME_TEXTS.formatPhysicalTitle}</p>
            <p className="mt-0.5 font-ui text-sm leading-normal text-gold-dim">{HOME_TEXTS.formatPhysicalText}</p>
          </div>
        </div>
        <div className="flex flex-[1_1_320px] items-start gap-3.5">
          <FormatIcon>
            <rect x="5" y="2.5" width="14" height="19" rx="2.5" />
            <path d="M11 18.5h2" />
          </FormatIcon>
          <div>
            <p className="font-ui text-base font-bold text-gold-pale">{HOME_TEXTS.formatDigitalTitle}</p>
            <p className="mt-0.5 font-ui text-sm leading-normal text-gold-dim">{HOME_TEXTS.formatDigitalText}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Stars({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <div className="mb-2 flex gap-0.5" aria-label={`${count} de 5 estrellas`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className={i < count ? "text-[#E5A93C]" : "text-[#E5A93C]/25"}>
          ★
        </span>
      ))}
    </div>
  );
}

/**
 * Producto estrella: la Guía Astrológica 2027, grande y primero. Debajo lleva «Qué incluye», la ayuda ante errores
 * y los testimonios reales del producto (los que cargas en Admin › Productos › Testimonios).
 * Si todavía no hay testimonios, el público no ve ese bloque; la administración ve marcadores para completar.
 */
export function HomeStar({
  product,
  isAdmin = false,
  giftSigns = [],
}: {
  product: HomeProduct;
  isAdmin?: boolean;
  /** Signos que ya tienen adelanto cargado (Admin › Adelantos de la guía). Si está vacío, no se muestra el botón del adelanto. */
  giftSigns?: { slug: string; name: string }[];
}) {
  const real = product.testimonials.slice(0, 3);
  const showPlaceholders = real.length === 0 && isAdmin;
  const showProof = real.length > 0 || showPlaceholders;
  return (
    <section id="guia" className="mx-auto mt-14 max-w-[1232px] scroll-mt-24 px-4 sm:mt-16">
      <div
        className="flex flex-wrap overflow-hidden rounded-[36px] text-white"
        style={{ background: "linear-gradient(120deg, #1B2A4A, #3B5C94)" }}
      >
        <div className="flex flex-[1_1_440px] flex-col justify-center gap-4 p-8 sm:p-14">
          <span className="font-ui text-xs font-bold uppercase tracking-[0.18em] text-[#E5A93C]">{HOME_TEXTS.starEyebrow}</span>
          <h2 className="font-display text-4xl leading-[1.08] text-white sm:text-[46px]">{product.title}</h2>
          <p className="max-w-[500px] font-body text-lg leading-relaxed text-[#D3D8E6]">{HOME_TEXTS.starText}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-[22px]">
            <Link
              href={`/tienda/${product.slug}`}
              data-cta="guia-quiero"
              className="focus-ring inline-block rounded-full bg-[#D9694A] px-[34px] py-[17px] font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#101A33] transition hover:bg-[#E8805F]"
            >
              {HOME_TEXTS.starCta}
            </Link>
            {product.price && <span className="font-ui text-3xl font-bold text-white">{product.price}</span>}
          </div>
          <span className="font-ui text-[13px] text-[#D3D8E6]">{HOME_TEXTS.starNote}</span>
          <GuiaAdelanto slug={product.slug} signs={giftSigns} />
        </div>
        <div className="flex flex-[1_1_440px] items-center justify-center p-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={GUIA_POSTER}
            alt={`Portada de ${product.title}`}
            className="max-h-[470px] max-w-full rounded-[14px] object-contain shadow-[0_24px_50px_rgba(0,0,0,0.45)]"
          />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-6">
        <div className="flex flex-[1_1_420px] flex-col gap-3.5 rounded-[28px] border border-noir-line bg-noir-surface p-7 sm:p-8">
          <h3 className="font-display text-2xl text-gold-pale">{HOME_TEXTS.starIncludesTitle}</h3>
          <ul className="flex flex-col gap-2.5">
            {HOME_TEXTS.starIncludes.map((item) => (
              <li key={item} className="flex gap-2.5 font-ui text-[15px] leading-normal text-gold-pale">
                <span aria-hidden="true" className="font-bold text-[#D9694A]">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 border-t border-noir-line pt-3.5 font-ui text-sm leading-relaxed text-gold-dim">
            {HOME_TEXTS.starHelp}{" "}
            <Link href="/contacto" className="font-bold text-gold hover:text-gold-bright">
              {HOME_TEXTS.starHelpLink} →
            </Link>
          </p>
        </div>

        {showProof && (
          <div className="flex flex-[1_1_420px] flex-col gap-3.5 rounded-[28px] border border-noir-line bg-noir-surface p-7 sm:p-8">
            <h3 className="font-display text-2xl text-gold-pale">{HOME_TEXTS.starProofTitle}</h3>
            {showPlaceholders && (
              <p className="rounded-xl bg-[#F3DDB0] px-3.5 py-2.5 font-ui text-xs leading-relaxed text-[#6B4300]">
                Solo lo ves tú (administración). Para reemplazar estos marcadores, carga los testimonios reales en Admin › Productos ›
                esta guía › Testimonios. Mientras no haya testimonios reales, el público no ve este bloque.
              </p>
            )}
            <div className="flex flex-col gap-3">
              {showPlaceholders
                ? [1, 2, 3].map((n) => (
                    <figure key={n} className="rounded-2xl border border-dashed border-gold/50 p-4">
                      <blockquote className="font-body text-base italic leading-relaxed text-gold-dim">
                        [TESTIMONIO REAL {n}]
                      </blockquote>
                      <figcaption className="mt-2 font-ui text-sm text-gold-dim">[NOMBRE O INICIALES {n}]</figcaption>
                    </figure>
                  ))
                : real.map((t, i) => (
                    <figure key={`${t.name}-${i}`} className="rounded-2xl border border-noir-line bg-white/60 p-4">
                      <Stars count={t.stars} />
                      <blockquote className="font-body text-base italic leading-relaxed text-gold-pale">
                        &ldquo;{t.text}&rdquo;
                      </blockquote>
                      {t.name && <figcaption className="mt-2 font-ui text-sm font-bold text-gold-pale">{t.name}</figcaption>}
                    </figure>
                  ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function HomeBooks({ products }: { products: HomeProduct[] }) {
  const items = products.filter((p) => p.cover).slice(0, 3);
  if (items.length === 0) return null;
  const order = [1, 2, 0]; // mostaza, azul y terracota
  return (
    <section className="mx-auto mt-20 max-w-[1232px] px-4" aria-labelledby="home-libros">
      <div className="mb-[26px] flex flex-wrap items-baseline justify-between gap-4">
        <h2 id="home-libros" className="font-display text-3xl text-gold-pale sm:text-4xl">
          {HOME_TEXTS.booksTitle}
        </h2>
        <span className="font-ui text-[15px] text-gold-dim">{HOME_TEXTS.booksNote}</span>
      </div>
      <div className="flex flex-wrap gap-6">
        {items.map((p, i) => (
          <Link key={p.slug} href={`/tienda/${p.slug}`} className="focus-ring group flex min-w-[240px] flex-[1_1_300px] flex-col gap-3.5">
            <div
              className="relative flex h-[410px] items-center justify-center overflow-hidden rounded-[28px] shadow-[0_24px_50px_rgba(0,0,0,0.35)]"
              style={{ background: TILE_COLORS[order[i % 3]] }}
            >
              {p.isNew && <NewTag />}
              <TiltBook src={p.cover as string} alt={p.alt} height={290} />
              {/* Tablet con la versión digital */}
              <div
                aria-hidden="true"
                className="absolute bottom-[34px] right-[8%] h-[190px] w-[136px] rotate-[7deg] rounded-[18px] bg-[#0b0b10] p-[9px]"
                style={{ boxShadow: "0 26px 40px rgba(0,0,0,0.55), inset 0 0 0 1.5px #2c2c36" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.cover as string} alt="" className="h-full w-full rounded-[10px] object-cover object-top" />
              </div>
            </div>
            <Caption title={p.title} price={p.price} />
          </Link>
        ))}
      </div>
      <div className="mt-8 text-center">
        <Link
          href="/tienda"
          data-cta="productos-todos"
          className="focus-ring inline-block rounded-full border-2 border-[#1B2A4A] px-[30px] py-[13px] font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#1B2A4A] transition hover:bg-[#1B2A4A] hover:text-[#F6EFE4]"
        >
          {HOME_TEXTS.booksAll}
        </Link>
      </div>
    </section>
  );
}

export function HomeLecturas({ services, memberDiscount = false }: { services: ReadingService[]; memberDiscount?: boolean }) {
  const items = services.slice(0, 3);
  if (items.length === 0) return null;
  return (
    <section id="lecturas" className="mx-auto mt-20 max-w-[1232px] scroll-mt-24 px-4" aria-labelledby="home-lecturas">
      <div className="mb-[26px] flex flex-wrap items-end justify-between gap-5">
        <div className="flex max-w-[620px] flex-col gap-2.5">
          <span className="font-ui text-xs font-bold uppercase tracking-[0.18em] text-gold">{HOME_TEXTS.lecturasEyebrow}</span>
          <h2 id="home-lecturas" className="font-display text-3xl leading-[1.1] text-gold-pale sm:text-[40px]">
            {HOME_TEXTS.lecturasTitle}
          </h2>
          <p className="font-body text-[17px] leading-relaxed text-gold-dim">{HOME_TEXTS.lecturasText}</p>
        </div>
        <Link
          href="/lecturas"
          className="focus-ring inline-block rounded-full bg-[#D9694A] px-[30px] py-[15px] font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#101A33] transition hover:bg-[#E8805F]"
        >
          {HOME_TEXTS.lecturasLink}
        </Link>
      </div>

      <div className="flex flex-wrap gap-[22px]">
        {items.map((s) => {
          const img = s.coverImage || readingImage(s.key);
          return (
            <Link
              key={s.key}
              href={`/lecturas?servicio=${s.key}#pedido`}
              className="focus-ring group flex min-w-[260px] flex-[1_1_280px] flex-col items-start gap-3.5 rounded-[28px] border border-noir-line bg-noir-surface p-7 transition hover:-translate-y-1 hover:border-gold"
            >
              {img && (
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full bg-black shadow-[0_10px_24px_rgba(27,42,74,0.25)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img} alt="" className="h-full w-full object-cover" />
                </div>
              )}
              <span className="inline-block rounded-full bg-[#F3DDB0] px-3 py-1 font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-[#6B4300]">
                {formatUsd(s.priceUsd)}
              </span>
              <span className="font-ui text-[22px] font-bold leading-tight text-gold-pale">{s.name}</span>
              <span className="font-ui text-[15px] leading-relaxed text-gold-dim [-webkit-box-orient:vertical] [-webkit-line-clamp:3] [display:-webkit-box] overflow-hidden">
                {s.summary}
              </span>
              <span className="mt-auto font-ui text-[13px] font-bold uppercase tracking-[0.08em] text-gold">Ver detalle →</span>
            </Link>
          );
        })}
      </div>

      <ul className="mt-[22px] flex flex-wrap gap-x-7 gap-y-2.5 font-ui text-sm text-gold-dim">
        {(memberDiscount ? [...HOME_TEXTS.lecturasChecks, HOME_TEXTS.lecturasMemberCheck] : HOME_TEXTS.lecturasChecks).map((c) => (
          <li key={c}>✓ {c}</li>
        ))}
      </ul>
    </section>
  );
}

export function HomeComunidad() {
  return (
    <section id="comunidad" className="mx-auto mt-20 max-w-[1232px] scroll-mt-24 px-4" aria-labelledby="home-comunidad">
      <div
        className="flex flex-col gap-9 rounded-[36px] px-6 py-12 text-white sm:px-12 sm:py-14"
        style={{ backgroundColor: "#1B2A4A", backgroundImage: STARS }}
      >
        <div className="flex max-w-[640px] flex-col gap-3.5">
          <div>
            <span className="inline-block rounded-full bg-[#D9694A] px-3 py-1 font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-[#101A33]">
              {HOME_TEXTS.memberChip}
            </span>
          </div>
          <h2 id="home-comunidad" className="font-display text-4xl leading-[1.1] text-white sm:text-[44px]">
            {HOME_TEXTS.comunidadTitle}
          </h2>
          <p className="font-body text-lg leading-relaxed text-[#D3D8E6]">{HOME_TEXTS.comunidadText}</p>
        </div>

        <div className="flex flex-wrap gap-7">
          {[
            { n: "1", title: HOME_TEXTS.comunidadFeature1Title, text: HOME_TEXTS.comunidadFeature1Text },
            { n: "2", title: HOME_TEXTS.comunidadFeature2Title, text: HOME_TEXTS.comunidadFeature2Text },
          ].map((f) => (
            <div key={f.n} className="flex flex-[1_1_220px] flex-col gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E5A93C] font-ui text-base font-bold text-[#101A33]">
                {f.n}
              </span>
              <span className="font-ui text-[17px] font-bold text-white">{f.title}</span>
              <span className="font-ui text-sm leading-relaxed text-[#D3D8E6]">{f.text}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/membresia"
            className="focus-ring inline-block rounded-full bg-[#D9694A] px-[30px] py-[15px] font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#101A33] transition hover:bg-[#E8805F]"
          >
            {HOME_TEXTS.comunidadCta}
          </Link>
          <span className="font-ui text-sm text-[#D3D8E6]">{HOME_TEXTS.comunidadNote}</span>
        </div>
      </div>
    </section>
  );
}

export function HomeJoin({
  planPrice,
  bullets,
  giftSigns,
}: {
  planPrice: string | null;
  bullets: string[];
  /** Signos que ya tienen adelanto cargado. Si está vacío, no se ofrece el regalo. */
  giftSigns: { slug: string; name: string }[];
}) {
  const gift = giftSigns.length > 0;
  return (
    <section id="newsletter" className="mx-auto mt-20 max-w-[1232px] scroll-mt-24 px-4" aria-labelledby="home-sumate">
      <div className="mx-auto mb-[30px] max-w-[680px] text-center">
        <span className="font-ui text-xs font-bold uppercase tracking-[0.18em] text-gold">{HOME_TEXTS.joinEyebrow}</span>
        <h2 id="home-sumate" className="mt-2.5 font-display text-3xl leading-[1.1] text-gold-pale sm:text-[40px]">
          {HOME_TEXTS.joinTitle}
        </h2>
      </div>

      {/* Primero lo gratuito: el formulario del newsletter y, al lado, qué es. La membresía va debajo. */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-[32px] border-2 border-[#E5A93C]/60 bg-noir-surface p-8 shadow-[0_18px_40px_-24px_rgba(27,42,74,0.45)] sm:p-10">
          <div>
            <span className="inline-block rounded-full bg-[#F3DDB0] px-3 py-1 font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-[#6B4300]">
              {gift ? HOME_TEXTS.giftChip : HOME_TEXTS.newsletterChip}
            </span>
          </div>
          <h3 className="font-display text-[30px] leading-[1.15] text-gold-pale">
            {gift ? HOME_TEXTS.giftTitle : HOME_TEXTS.newsletterTitle}
          </h3>
          <p className="font-body text-base leading-relaxed text-gold-dim">
            {gift ? HOME_TEXTS.giftText : HOME_TEXTS.newsletterText}
          </p>
          <div className="mt-1.5">
            <HomeSubscribeForm
              id="home-sumate-email"
              button={gift ? HOME_TEXTS.giftButton : HOME_TEXTS.newsletterButton}
              variant="light"
              signs={gift ? giftSigns : undefined}
            />
          </div>
          <span className="font-ui text-[13px] text-gold-dim">{HOME_TEXTS.newsletterNote}</span>
        </div>

        <aside
          id="que-es-el-newsletter"
          aria-labelledby="que-es-el-newsletter-titulo"
          className="scroll-mt-24 rounded-[32px] border border-noir-line bg-noir-surface p-8 sm:p-10"
        >
          <h3 id="que-es-el-newsletter-titulo" className="font-display text-[26px] leading-[1.15] text-gold-pale">
            Qué es
          </h3>
          <p className="mt-3 font-body text-[15px] leading-relaxed text-gold-dim">
            Zodiac Noir hace astrología humanista, arquetípica y junguiana, con arteterapia. No es horóscopo ni oráculo. Usa el cielo
            como un lenguaje simbólico para entenderse mejor, no para predecir. El lema de la marca es «El cielo como espejo». El
            newsletter es la forma de tener ese enfoque una vez por semana, con tiempo para leerlo con calma.
          </p>

          <h4 className="mt-6 font-ui text-xs font-bold uppercase tracking-[0.14em] text-gold">Qué recibe la persona cada viernes</h4>
          <ul className="mt-3 flex flex-col gap-2.5">
            {NEWSLETTER_RECIBES.map((it) => (
              <li key={it.title} className="font-body text-[15px] leading-relaxed text-gold-dim">
                <span className="font-bold text-gold-pale">{it.title}.</span> {it.text}
              </li>
            ))}
          </ul>

          <h4 className="mt-6 font-ui text-xs font-bold uppercase tracking-[0.14em] text-gold">Por qué alguien querría suscribirse</h4>
          <ul className="mt-3 flex flex-col gap-2.5">
            {NEWSLETTER_POR_QUE.map((it) => (
              <li key={it.title} className="font-body text-[15px] leading-relaxed text-gold-dim">
                <span className="font-bold text-gold-pale">{it.title}.</span> {it.text}
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <div className="mt-6 flex flex-col gap-4 rounded-[32px] bg-[#1B2A4A] p-8 text-white sm:p-10 md:flex-row md:items-center md:justify-between md:gap-10">
        <div className="flex max-w-[640px] flex-col gap-3">
          <div>
            <span className="inline-block rounded-full bg-[#D9694A] px-3 py-1 font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-[#101A33]">
              {HOME_TEXTS.memberChip}
            </span>
          </div>
          <h3 className="font-display text-[30px] leading-[1.15] text-white">{HOME_TEXTS.memberTitle}</h3>
          <p className="font-body text-base leading-relaxed text-[#D3D8E6]">{HOME_TEXTS.memberText}</p>
          <ul className="flex flex-col gap-2.5">
            {bullets.map((b) => (
              <li key={b} className="flex gap-2.5 font-ui text-[15px] leading-normal text-[#D3D8E6]">
                <span aria-hidden="true" className="font-bold text-[#E5A93C]">
                  ✓
                </span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap items-center gap-[18px]">
          <Link
            href="/membresia"
            className="focus-ring inline-block rounded-full bg-[#D9694A] px-[30px] py-[15px] font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#101A33] transition hover:bg-[#E8805F]"
          >
            {HOME_TEXTS.memberCta}
          </Link>
          {planPrice && <span className="font-ui text-xl font-bold text-white">{planPrice}</span>}
        </div>
      </div>
    </section>
  );
}
