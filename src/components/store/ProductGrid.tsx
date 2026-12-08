"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AmazonPrice } from "@/components/store/ProductDetail";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { useCart } from "@/components/cart/CartProvider";
import type { ProductViewModel } from "@/lib/store-products";
import { cardPrice, hasPdfOffer } from "@/lib/store-designs";
import { CoverTile, tileIndexFor } from "@/components/store/CoverTile";
import { BTN_PRIMARY } from "@/lib/ui-buttons";
import { formatUsdAmount } from "@/lib/pricing";
import { offerValidityText } from "@/lib/offer-dates";

export type { ProductViewModel } from "@/lib/store-products";

const ARROW_CLASS =
  "focus-ring absolute top-[165px] z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#1B2A4A] shadow-lg transition hover:bg-white sm:flex";

/**
 * Productos de la tienda. Cada tarjeta lleva a la página propia del producto, donde está la ficha completa.
 * Para productos con precio en dólares y el carrito abierto, la tarjeta trae su botón «Agregar al carrito».
 * layout="grid": cuadrícula de varias filas (listado de una categoría).
 * layout="row": una sola fila que se desliza con el dedo o con las flechas (secciones de la tienda general).
 */
export function ProductGrid({
  products,
  initialProductSlug,
  layout = "grid",
}: {
  products: ProductViewModel[];
  layout?: "grid" | "row";
  /** Enlaces viejos del estilo /tienda?producto=...: llevan directo a la página del producto. */
  initialProductSlug?: string;
  // Se acepta por compatibilidad con las páginas que ya lo envían; ya no se usa.
  sectionId?: string;
}) {
  const router = useRouter();
  const cart = useCart();
  const isRow = layout === "row";
  const listRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: false });

  // Las flechas aparecen solo si hay algo más para ver hacia ese lado.
  const updateEdges = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setEdges({ atStart: el.scrollLeft <= 4, atEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    if (!isRow) return;
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [isRow, updateEdges, products.length]);

  const scrollPage = (direction: 1 | -1) => {
    const el = listRef.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: "smooth" });
  };

  useEffect(() => {
    if (!initialProductSlug) return;
    const match = products.find((p) => p.slug === initialProductSlug || p.designs.some((d) => d.slug === initialProductSlug));
    if (!match) return;
    const isDesign = match.designs.some((d) => d.slug === initialProductSlug);
    router.replace(`/tienda/${match.slug}${isDesign ? `?diseno=${encodeURIComponent(initialProductSlug)}` : ""}`);
  }, [initialProductSlug, products, router]);

  const list = (
    <ul
      ref={listRef}
      onScroll={isRow ? updateEdges : undefined}
      className={
        isRow
          ? "flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth pb-5 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          : "mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
      }
    >
      {products.map((product) => {
        const href = `/tienda/${product.slug}`;
        const firstDesign = product.designs[0];
        // Portada completa: se prefiere la imagen alta (hero) y, si no existe, la de la tarjeta. Una colección sin
        // portada propia usa la de su primer diseño.
        const stageImage = product.coverImage ?? product.heroImage ?? firstDesign?.coverImage ?? firstDesign?.heroImage ?? null;
        const hasPdf = hasPdfOffer(product);
        const price = cardPrice(product);
        const promo = product.campaign ?? product.designs.find((d) => d.campaign)?.campaign ?? null;
        const isCollection = product.designs.length > 0;
        const hasSample = product.hasSample || product.designs.some((d) => d.hasSample);
        const useCartFlow = cart.enabled && !isCollection && !product.owned && Boolean(product.priceUsd && product.priceUsd > 0);
        const formats = [
          hasPdf ? "PDF" : null,
          product.amazonKindleUrl ? "Kindle" : null,
          product.amazonPaperbackUrl ? "Libro físico" : null,
        ].filter((f): f is string => Boolean(f));

        return (
          <li
            key={product.id}
            className={isRow ? "flex w-[78%] shrink-0 snap-start sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-3.75rem)/4)]" : "flex"}
          >
            <article className="relative flex w-full flex-col overflow-hidden rounded-[28px] border border-gold/25 bg-noir-bg shadow-[0_14px_34px_-16px_rgba(27,42,74,0.35)] transition duration-300 hover:-translate-y-1 hover:border-gold/60">
              <Link href={href} tabIndex={-1} aria-hidden="true" className="group relative block">
                {stageImage ? (
                  <CoverTile src={stageImage} alt="" colorIndex={tileIndexFor(product.slug)} isNew={product.isNew && !product.owned} rounded="rounded-none" />
                ) : (
                  <div className="flex h-[330px] items-center justify-center bg-gradient-to-b from-noir-surface to-noir-surface2" />
                )}
                {price && price.original !== null && (
                  <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-full bg-gold px-3 py-1 font-ui text-xs font-bold uppercase tracking-wide text-noir-bg shadow-md">
                    −{price.pct}%
                  </span>
                )}
                {product.owned && (
                  <span className="pointer-events-none absolute right-3 top-3 z-10 rounded-full bg-gold px-3 py-1 font-ui text-xs font-bold uppercase tracking-wide text-noir-bg">
                    Ya lo tienes
                  </span>
                )}
                {hasSample && !product.owned && (
                  <span className="pointer-events-none absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#3A2470] px-3 py-1.5 font-ui text-[11px] font-bold uppercase tracking-wide text-[#43E0D0] shadow-md">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true">
                      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    Muestra gratis
                  </span>
                )}
              </Link>

              <div className="flex flex-1 flex-col gap-2.5 border-t border-gold/20 p-4">
                <h3 className="font-display text-lg font-semibold leading-snug text-gold-pale">
                  <Link href={href} className="focus-ring hover:text-gold">
                    {product.title}
                  </Link>
                </h3>
                <p className="font-ui text-xs text-gold-dim">
                  {isCollection && product.designs.length > 1 ? `${product.designs.length} diseños · ` : ""}
                  {formats.length > 0 ? formats.join(" · ") : ""}
                  {hasPdf ? " · pago único" : ""}
                </p>

                <div className="mt-auto">
                  <p className="font-ui text-xl font-bold text-gold-pale">
                    {price ? (
                      <>
                        {price.isFrom && <span className="mr-1 text-xs font-normal text-gold-dim">Desde</span>}
                        {price.original !== null && (
                          <span className="mr-1.5 text-sm font-normal text-gold-dim line-through">
                            <span className="sr-only">Precio de lista: </span>
                            {formatUsdAmount(price.original)}
                          </span>
                        )}
                        {formatUsdAmount(price.amount)}
                      </>
                    ) : product.priceArs ? (
                      `ARS ${product.priceArs.toLocaleString("es-AR")}`
                    ) : product.amazonKindlePrice ? (
                      <AmazonPrice value={product.amazonKindlePrice} />
                    ) : (
                      ""
                    )}
                  </p>
                  {price && price.original !== null && promo && (
                    <p className="mt-1 font-ui text-[11px] leading-snug text-gold-dim">{offerValidityText(promo.startsAt, promo.endsAt)}.</p>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  {useCartFlow ? (
                    <AddToCartButton productId={product.id} compact />
                  ) : (
                    <Link
                      href={href}
                      className={BTN_PRIMARY}
                    >
                      {isCollection ? "Elegir diseño" : "Ver producto"}
                    </Link>
                  )}
                </div>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );

  if (!isRow) return list;

  return (
    <div className="relative mt-3">
      {list}
      {!edges.atStart && (
        <button type="button" onClick={() => scrollPage(-1)} aria-label="Productos anteriores" className={`${ARROW_CLASS} left-2`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
      )}
      {!edges.atEnd && (
        <button type="button" onClick={() => scrollPage(1)} aria-label="Más productos" className={`${ARROW_CLASS} right-2`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      )}
    </div>
  );
}
