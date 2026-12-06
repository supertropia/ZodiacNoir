import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma, safeQuery } from "@/lib/prisma";
import { ProductGrid } from "@/components/store/ProductGrid";
import { StoreViewTracker } from "@/components/store/StoreViewTracker";
import { StoreNav } from "@/components/store/StoreNav";
import type { ProductViewModel } from "@/lib/store-products";
import { loadStoreCatalog } from "@/lib/store-catalog";
import { categoryHref, categoryIdsOf } from "@/lib/store-categories";
import { buildProductListItems } from "@/lib/store-jsonld";
import { serializeJsonLd } from "@/lib/seo";
import { getUsdArsQuote } from "@/lib/exchange-rate";
import { getPaypalVisibility } from "@/lib/paypal-access";
import { FX_NOTE } from "@/lib/pricing";
import { pageMetadata } from "@/lib/page-seo";
import { getPublicStoreBanner } from "@/lib/store-banner";
import { StoreBanner } from "@/components/store/StoreBanner";
import { EventBanner } from "@/components/store/EventBanner";
import { PreviewBar } from "@/components/store/PreviewBar";
import { StoreThemeShell } from "@/components/store/StoreThemeShell";
import { isAdminEmail } from "@/lib/admin";
import { loadActiveEvent, loadPreviewEvent } from "@/lib/campaign-event";
import { getStoreTheme } from "@/lib/store-themes";

const SITE_URL = process.env.NEXTAUTH_URL || "https://zodiacnoirweb.com";

const PAGE_TITLE = "Tienda de astrología: e-books e imprimibles";
const PAGE_DESCRIPTION =
  "E-books de astrología humanista y material imprimible (calendarios astrológicos, cuadernos de trabajo): tránsitos, lunaciones y efemérides. Descarga el PDF al instante o pide los libros en Amazon desde cualquier país.";

// Cuántos productos se muestran por categoría en la tienda general antes del botón «Ver todos».
const PRODUCTS_PER_SECTION = 8;

export const dynamic = "force-dynamic";

// Se usa generateMetadata (y no un objeto fijo) para que, al compartir la tienda en redes,
// la vista previa muestre la portada de un libro real en lugar de quedar sin imagen.
export async function generateMetadata({ searchParams }: { searchParams: { vista?: string; muestra?: string } }): Promise<Metadata> {
  let shareImage: string | null = null;
  try {
    const first = await safeQuery(() =>
      prisma.product.findFirst({
        where: { published: true, parentId: null, isCollection: false },
        orderBy: { createdAt: "desc" },
        select: { coverImage: true, heroImage: true },
      })
    );
    shareImage = first?.coverImage ?? first?.heroImage ?? null;
  } catch {
    shareImage = null;
  }

  const metadata = await pageMetadata("tienda", {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    alternates: { canonical: "/tienda" },
    openGraph: {
      title: `${PAGE_TITLE} · Zodiac Noir`,
      description: PAGE_DESCRIPTION,
      url: "/tienda",
      type: "website",
      locale: "es_LA",
      ...(shareImage ? { images: [{ url: shareImage, alt: "Productos de astrología de Zodiac Noir" }] } : {}),
    },
    twitter: {
      card: shareImage ? "summary_large_image" : "summary",
      title: `${PAGE_TITLE} · Zodiac Noir`,
      description: PAGE_DESCRIPTION,
      ...(shareImage ? { images: [shareImage] } : {}),
    },
  });
  // La vista previa del panel nunca se indexa.
  return searchParams?.vista || searchParams?.muestra ? { ...metadata, robots: { index: false, follow: false } } : metadata;
}

const FAQ: { q: string; a: string }[] = [
  {
    q: "¿Cómo recibo el PDF después de pagar?",
    a: "Apenas se confirma el pago, el botón de descarga aparece en la ficha del producto (si compraste con tu cuenta) y además te envío el enlace por correo. Si no lo ves en tu bandeja de entrada, revisa la carpeta de spam o correo no deseado.",
  },
  {
    q: "¿En qué moneda están los precios?",
    a: "Todos los precios están en dólares (USD), para que se mantengan estables. Si pagas con Mercado Pago, que cobra en pesos argentinos, convierto el precio al dólar blue del día, con un pequeño margen por la variación hasta que el pago se acredita; ves el monto en pesos antes de pagar. Si pagas con PayPal, se cobra directamente en dólares.",
  },
  {
    q: "¿Puedo comprar desde fuera de Latinoamérica?",
    a: "Sí. El PDF directo se paga con Mercado Pago (Latinoamérica) o con PayPal, que funciona en todo el mundo. También puedes pedir el libro en Amazon, en versión Kindle o en papel; el envío y la entrega dependen de Amazon según tu ubicación.",
  },
  {
    q: "¿Qué diferencia hay entre el PDF, el Kindle y el libro físico?",
    a: "El PDF se descarga al instante y lo puedes leer en cualquier dispositivo. El Kindle es la versión digital para la app o el lector de Amazon. El libro físico es la edición impresa que Amazon te envía a casa. El contenido es el mismo; cambia el formato y la forma de recibirlo.",
  },
  {
    q: "¿Qué es un imprimible?",
    a: "Es material en PDF pensado para imprimir en casa (o usar en pantalla), como los calendarios astrológicos y los cuadernos de trabajo. Lo pagas una vez, lo descargas al instante y lo imprimes las veces que necesites para tu uso personal.",
  },
  {
    q: "¿Qué significa que un producto tenga varios diseños?",
    a: "Algunos productos, como los calendarios, existen en distintos estilos o formatos. Todos comparten la misma descripción y lo que cambia es el diseño: en la ficha eliges el que más te guste y ves su portada y su precio antes de comprar.",
  },
  {
    q: "¿Necesito saber astrología para usar estos productos?",
    a: "Depende del título. En la ficha de cada libro, la sección «Para quién es esto» te indica el nivel y a quién está dirigido, para que elijas el que mejor se ajusta a ti.",
  },
  {
    q: "¿Quién escribe estos libros?",
    a: "Zodiac Noir: una mirada de astrología humanista y psicología astrológica, con base en el despliegue temporal, la psicología junguiana y el trabajo con símbolos. Puedes conocer más en la página Quién soy.",
  },
  {
    q: "Tuve un problema con mi compra, ¿qué hago?",
    a: "Escríbeme desde la página de contacto con el correo que usaste al pagar y te ayudo a resolverlo.",
  },
];

export default async function TiendaPage({
  searchParams,
}: {
  searchParams: { compra?: string; producto?: string; vista?: string; muestra?: string };
}) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email ?? null;
  const isLoggedIn = Boolean(email);

  // Cotización del dólar (para mostrar el equivalente en pesos) y quién ve el botón de PayPal.
  const quote = await getUsdArsQuote();
  const paypal = await getPaypalVisibility();

  // Vista previa privada (solo administradora): ?vista=e:<evento> o ?vista=t:<plantilla>.
  const preview =
    typeof searchParams?.vista === "string" && isAdminEmail(email) ? await loadPreviewEvent(searchParams.vista) : null;
  const event = preview ?? (await loadActiveEvent());

  const catalog = await loadStoreCatalog(email, { fxRate: quote?.rate ?? null, paypal, event });
  // Con un evento encendido, el banner se arma solo; si no, se usa el banner con imagen (si está visible).
  const banner = event ? null : await getPublicStoreBanner();
  const { tree, products: allProducts, uncategorized: allUncategorized } = catalog;

  // Enlaces viejos del estilo /tienda?producto=...: llevan directo a la página propia del producto.
  const requestedSlug = searchParams?.producto;
  if (requestedSlug && !searchParams?.vista) {
    const match = allProducts.find((p) => p.slug === requestedSlug || p.designs.some((d) => d.slug === requestedSlug));
    if (match) {
      const isDesign = match.designs.some((d) => d.slug === requestedSlug);
      redirect(`/tienda/${match.slug}${isDesign ? `?diseno=${encodeURIComponent(requestedSlug)}` : ""}`);
    }
  }

  // Filtro «Con muestra gratis»: deja solo los productos (o colecciones) que tienen muestra.
  const hasSample = (p: ProductViewModel) => p.hasSample || p.designs.some((d) => d.hasSample);
  const sampleCount = allProducts.filter(hasSample).length;
  const sampleOnly = searchParams?.muestra === "1" && sampleCount > 0;
  const products = sampleOnly ? allProducts.filter(hasSample) : allProducts;
  const uncategorized = sampleOnly ? allUncategorized.filter(hasSample) : allUncategorized;

  // Una sección por categoría principal, con sus subcategorías incluidas.
  const sections = tree.map((category) => {
    const ids = new Set(categoryIdsOf(category));
    return { category, items: products.filter((p) => p.categoryId !== null && ids.has(p.categoryId)) };
  });

  // Si el enlace trae ?producto=..., esa sección se muestra completa para que la ficha pueda abrirse.
  const requested = searchParams?.producto;
  const hasRequested = (items: ProductViewModel[]) =>
    Boolean(requested) && items.some((p) => p.slug === requested || p.designs.some((d) => d.slug === requested));

  // Datos estructurados (schema.org): le explican a Google que esta página es un catálogo,
  // con el nombre, la descripción, la portada y el precio de cada producto.
  const pageUrl = `${SITE_URL}/tienda`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#pagina`,
        url: pageUrl,
        name: `${PAGE_TITLE} · Zodiac Noir`,
        description: PAGE_DESCRIPTION,
        inLanguage: "es",
        isPartOf: { "@type": "WebSite", name: "Zodiac Noir", url: SITE_URL },
        mainEntity: { "@id": `${pageUrl}#catalogo` },
      },
      {
        "@type": "ItemList",
        "@id": `${pageUrl}#catalogo`,
        name: "Catálogo de e-books e imprimibles de astrología",
        numberOfItems: products.length,
        itemListElement: buildProductListItems(products, SITE_URL),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Tienda", item: pageUrl },
        ],
      },
    ],
  };
  const jsonLdString = serializeJsonLd(jsonLd);

  const page = (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString }} />
      <StoreViewTracker kind="page" />

      {/* Banner automático del evento del calendario (Admin › Calendario de campañas) */}
      {event && <EventBanner event={event} />}
      {/* Banner con imagen (se cambia desde Admin › Campañas) */}
      {banner && <StoreBanner banner={banner} />}

      {/* Presentación de la tienda */}
      <header className="max-w-3xl">
        <h1 className="font-display text-3xl leading-tight text-gold-pale sm:text-4xl">
          {sampleOnly ? "Productos con muestra gratis" : "Tienda de astrología"}
        </h1>
        <p className="mt-3 font-body text-xl leading-relaxed text-gold-pale/90">
          {sampleOnly
            ? "Descarga la muestra en PDF de cada producto y mira cómo es por dentro antes de comprar."
            : "E-books e imprimibles para entender el cielo y llevarlo a tu día a día. Pagas una vez y descargas al instante."}
        </p>
        <ul className="mt-4 flex flex-wrap gap-2.5 font-ui text-xs uppercase tracking-wide text-gold-pale">
          <li className="rounded-full border border-gold/40 bg-gold/10 px-3.5 py-1.5">PDF · pago único · descarga inmediata</li>
          <li className="rounded-full border border-gold/40 bg-gold/10 px-3.5 py-1.5">Libros en Kindle y papel (Amazon)</li>
          <li className="rounded-full border border-gold/40 bg-gold/10 px-3.5 py-1.5">Disponible en todo el mundo</li>
        </ul>
        <p className="mt-4 font-ui text-sm leading-relaxed text-gold-dim">
          Todos los precios están en dólares (USD). {FX_NOTE} Con PayPal se cobra directamente en dólares.
        </p>
      </header>

      {searchParams?.compra === "1" && (
        <div className="mt-8 rounded-xl border border-gold/30 bg-gold/10 px-5 py-4 font-ui text-sm text-gold-pale" role="status">
          {isLoggedIn ? (
            <>
              ¡Gracias por tu compra! Se está confirmando el pago, puede tardar unos segundos.
              Si no ves el botón de descarga todavía, actualiza esta página en un momento.
            </>
          ) : (
            <>
              ¡Gracias por tu compra! Revisa el correo electrónico que usaste al pagar en Mercado
              Pago: ahí te llega el link de descarga de tu PDF apenas se confirme el pago
              (puede tardar unos minutos). <strong>Si no lo ves en tu bandeja de entrada, revisa
              la carpeta de spam o correo no deseado</strong>, a veces llega ahí.
            </>
          )}
        </div>
      )}
      {searchParams?.compra === "pendiente" && (
        <div className="mt-8 rounded-xl border border-gold/30 bg-gold/10 px-5 py-4 font-ui text-sm text-gold-pale" role="status">
          Tu pago quedó pendiente de confirmación (por ejemplo, si elegiste pagar en efectivo).
          En cuanto se acredite podrás descargar el PDF desde aquí con el mismo email.
        </div>
      )}
      {searchParams?.compra === "error" && (
        <div className="mt-8 rounded-xl border border-wine/50 bg-wine/10 px-5 py-4 font-ui text-sm text-wine-bright" role="alert">
          Hubo un problema con el pago y no se completó. Puedes intentarlo de nuevo cuando quieras.
        </div>
      )}

      {/* Navegación por categorías */}
      {tree.length > 0 && (
        <div className="mt-10">
          <StoreNav tree={tree} totalCount={allProducts.length} sampleOnly={sampleOnly} sampleCount={sampleCount} />
        </div>
      )}

      {products.length === 0 ? (
        <section aria-labelledby="catalogo-titulo" className="mt-10">
          <h2 id="catalogo-titulo" className="font-display text-2xl text-gold-pale">
            Catálogo
          </h2>
          <div className="mt-6 rounded-xl border border-gold/20 bg-noir-surface/50 p-6 font-ui text-sm text-gold-dim">
            Todavía no hay productos disponibles. Vuelve pronto: estoy preparando material nuevo.
          </div>
        </section>
      ) : (
        <>
          {/* Franja de la muestra gratis */}
          {!sampleOnly && sampleCount > 0 && (
            <section
              aria-labelledby="muestra-titulo"
              className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-2xl border-2 border-dashed border-[#E5A93C] bg-noir-surface px-6 py-5"
            >
              <div className="max-w-3xl">
                <h2 id="muestra-titulo" className="font-display text-xl text-gold-pale">
                  Prueba antes de comprar
                </h2>
                <p className="mt-1 font-body text-lg leading-relaxed text-gold-pale/80">
                  Cada producto con esta etiqueta tiene una muestra gratis en PDF. Déjame tu correo y te la envío al instante.
                </p>
              </div>
              <Link
                href="/tienda?muestra=1"
                className="focus-ring inline-flex min-h-[48px] items-center rounded-full border-2 border-gold-pale px-6 font-ui text-sm font-bold text-gold-pale transition hover:bg-gold-pale/10"
              >
                Ver productos con muestra gratis
              </Link>
            </section>
          )}
          {sampleOnly && (
            <p className="mt-8 font-ui text-sm text-gold-dim">
              <Link href="/tienda" className="focus-ring text-gold-pale underline decoration-gold decoration-2 underline-offset-4 hover:text-gold">
                ← Ver toda la tienda
              </Link>
            </p>
          )}

          {/* Una sección por categoría */}
          {sections.filter(({ items }) => !sampleOnly || items.length > 0).map(({ category, items }) => {
            const showAll = items.length <= PRODUCTS_PER_SECTION || hasRequested(items);
            const shown = showAll ? items : items.slice(0, PRODUCTS_PER_SECTION);
            return (
              <section key={category.id} aria-labelledby={`seccion-${category.slug}`} className="mt-16">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <h2 id={`seccion-${category.slug}`} className="font-display text-2xl text-gold-pale">
                    {category.name}
                  </h2>
                  <Link
                    href={categoryHref(category.slug)}
                    className="focus-ring font-ui text-sm text-gold-pale underline decoration-gold decoration-2 underline-offset-4 hover:text-gold"
                  >
                    Ver todo en {category.name} →
                  </Link>
                </div>
                {category.description && (
                  <p className="mt-3 max-w-3xl font-body text-lg leading-relaxed text-gold-pale/80">{category.description}</p>
                )}
                <ProductGrid products={shown} initialProductSlug={requested} sectionId={`cat-${category.slug}`} />
                {!showAll && (
                  <div className="mt-6 text-center">
                    <Link
                      href={categoryHref(category.slug)}
                      className="focus-ring inline-block rounded-full border border-gold/50 px-5 py-2.5 font-ui text-sm uppercase tracking-wide text-gold-pale transition hover:bg-gold/10"
                    >
                      Ver los {items.length} productos de {category.name}
                    </Link>
                  </div>
                )}
              </section>
            );
          })}

          {/* Productos sin categoría (por ejemplo, si se borró su categoría) */}
          {uncategorized.length > 0 && (
            <section aria-labelledby="otros-titulo" className="mt-16">
              <h2 id="otros-titulo" className="font-display text-2xl text-gold-pale">
                Otros productos
              </h2>
              <ProductGrid products={uncategorized} initialProductSlug={requested} sectionId="otros" />
            </section>
          )}
        </>
      )}

      {/* Cómo funciona */}
      <section aria-labelledby="como-funciona-titulo" className="mt-16">
        <h2 id="como-funciona-titulo" className="font-display text-2xl text-gold-pale">
          Cómo funciona
        </h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          {[
            ["1", "Elige", "tu producto y, si quieres, descarga primero la muestra gratis."],
            ["2", "Agrega al carrito", "y paga con Mercado Pago o PayPal al final."],
            ["3", "Descarga", "el PDF al instante; también te llega por correo."],
          ].map(([n, bold, rest]) => (
            <li key={n} className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E5A93C] font-ui text-lg font-bold text-[#1B2A4A]">{n}</span>
              <span className="font-body text-lg leading-relaxed text-gold-pale/90">
                <strong className="font-semibold text-gold-pale">{bold}</strong> {rest}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Cómo conseguir los libros */}
      <section aria-labelledby="formas-titulo" className="mt-16">
        <h2 id="formas-titulo" className="font-display text-2xl text-gold-pale">
          Dos formas de conseguir tus productos
        </h2>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-gold/25 bg-noir-surface/60 p-6">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-8 w-8 text-gold" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14" />
            </svg>
            <h3 className="mt-3 font-display text-lg text-gold-pale">PDF directo en esta tienda</h3>
            <p className="mt-2 font-body text-lg leading-relaxed text-gold-pale/80">
              Pago único con Mercado Pago (Latinoamérica) o con PayPal. Cuando se confirma el pago, descargas el
              PDF al instante y también lo recibes por correo. Ideal si quieres empezar hoy mismo, tanto con e-books como con imprimibles.
            </p>
          </div>
          <div className="rounded-2xl border border-gold/25 bg-noir-surface/60 p-6">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-8 w-8 text-gold" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
            </svg>
            <h3 className="mt-3 font-display text-lg text-gold-pale">Amazon, desde cualquier país</h3>
            <p className="mt-2 font-body text-lg leading-relaxed text-gold-pale/80">
              Si estás fuera de Latinoamérica o prefieres el papel, abre la ficha del e-book y elige Kindle o
              libro físico. Amazon se encarga del pago, el envío y la entrega según tu ubicación.
            </p>
          </div>
        </div>
      </section>

      {/* Preguntas frecuentes */}
      <section aria-labelledby="faq-titulo" className="mt-16">
        <h2 id="faq-titulo" className="font-display text-2xl text-gold-pale">
          Preguntas frecuentes
        </h2>
        <div className="mt-6 divide-y divide-gold/20 rounded-2xl border border-gold/25 bg-noir-surface/40">
          {FAQ.map((item) => (
            <details key={item.q} className="group px-5 py-4 sm:px-6">
              <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-4 font-display text-base text-gold-pale [&::-webkit-details-marker]:hidden">
                <span>{item.q}</span>
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gold/40 font-ui text-lg leading-none text-gold transition-transform duration-300 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-3xl font-body text-lg leading-relaxed text-gold-pale/80">{item.a}</p>
              {item.q.startsWith("¿Quién escribe") && (
                <Link href="/sobre-nosotros" className="focus-ring mt-2 inline-block font-ui text-sm text-gold-pale underline decoration-gold decoration-2 underline-offset-4 hover:text-gold">
                  Conocer más sobre Zodiac Noir
                </Link>
              )}
              {item.q.startsWith("Tuve un problema") && (
                <Link href="/contacto" className="focus-ring mt-2 inline-block font-ui text-sm text-gold-pale underline decoration-gold decoration-2 underline-offset-4 hover:text-gold">
                  Ir a la página de contacto
                </Link>
              )}
            </details>
          ))}
        </div>
      </section>

      {/* Invitación a la membresía y a los artículos */}
      <section className="mt-16 rounded-2xl border border-gold/30 bg-gold/5 px-6 py-8 text-center sm:px-10">
        <h2 className="font-display text-xl text-gold-pale sm:text-2xl">¿Prefieres seguir leyendo conmigo?</h2>
        <p className="mx-auto mt-3 max-w-2xl font-body text-lg leading-relaxed text-gold-pale/80">
          En el sitio publico artículos de astrología sobre lunaciones, eclipses y tránsitos. Con la membresía
          accedes además a los artículos premium.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            href="/blog"
            className="focus-ring rounded-full border border-gold/50 px-5 py-2.5 font-ui text-sm uppercase tracking-wide text-gold-pale transition hover:bg-gold/10"
          >
            Ver el blog
          </Link>
          <Link
            href="/membresia"
            className="focus-ring rounded-full bg-gold px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
          >
            Conocer la membresía
          </Link>
        </div>
      </section>
    </div>
  );

  // En la vista previa se muestra la tienda con la plantilla del evento elegido y una franja que avisa que es privada.
  if (preview) {
    return (
      <>
        <PreviewBar name={preview.name} />
        <StoreThemeShell theme={getStoreTheme(preview.themeId)}>{page}</StoreThemeShell>
      </>
    );
  }
  return page;
}
