"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AmazonPrice } from "@/components/store/ProductDetail";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { useCart } from "@/components/cart/CartProvider";
import type { ProductViewModel } from "@/lib/store-products";
import { cardPrice, hasPdfOffer } from "@/lib/store-designs";
import { formatUsdAmount } from "@/lib/pricing";
import { offerValidityText } from "@/lib/offer-dates";

export type { ProductViewModel } from "@/lib/store-products";

const OUTLINE_BUTTON =
  "focus-ring flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border-2 border-gold-pale px-4 py-2 font-ui text-sm font-bold text-gold-pale transition hover:bg-gold-pale/10";

/**
 * Cuadrícula de productos de la tienda. Cada tarjeta lleva a la página propia del producto, donde está la ficha completa.
 * Para productos con precio en dólares y el carrito abierto, la tarjeta trae su botón «Agregar al carrito».
 */
export function ProductGrid({
  products,
  initialProductSlug,
}: {
  products: ProductViewModel[];
  /** Enlaces viejos del estilo /tienda?producto=...: llevan directo a la página del producto. */
  initialProductSlug?: string;
  // Se acepta por compatibilidad con las páginas que ya lo envían; ya no se usa.
  sectionId?: string;
}) {
  const router = useRouter();
  const cart = useCart();

  useEffect(() => {
    if (!initialProductSlug) return;
    const match = products.find((p) => p.slug === initialProductSlug || p.designs.some((d) => d.slug === initialProductSlug));
    if (!match) return;
    const isDesign = match.designs.some((d) => d.slug === initialProductSlug);
    router.replace(`/tienda/${match.slug}${isDesign ? `?diseno=${encodeURIComponent(initialProductSlug)}` : ""}`);
  }, [initialProductSlug, products, router]);

  return (
    <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {products.map((product) => {
        const href = `/tienda/${product.slug}`;
        const firstDesign = product.designs[0];
        // Portada completa: se prefiere la imagen alta (hero) y, si no existe, la de la tarjeta. Una colección sin
        // portada propia usa la de su primer diseño.
        const stageImage = product.heroImage ?? product.coverImage ?? firstDesign?.coverImage ?? firstDesign?.heroImage ?? null;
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
          <li key={product.id} className="flex">
            <article className="relative flex w-full flex-col overflow-hidden rounded-2xl border border-gold/25 bg-noir-bg transition duration-300 hover:border-gold/60 hover:shadow-[0_18px_40px_-18px_rgba(38,24,63,0.35)]">
              <Link href={href} tabIndex={-1} aria-hidden="true" className="group relative block">
                <div className="flex aspect-[4/5] items-center justify-center bg-gradient-to-b from-noir-surface to-noir-surface2 p-5">
                  {stageImage ? (
                    <img
                      src={stageImage}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="max-h-full max-w-full rounded-lg object-contain shadow-[0_14px_30px_-10px_rgba(18,13,28,0.55)] ring-1 ring-gold/30 transition duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <span className="font-display text-5xl text-gold/50" aria-hidden="true" />
                  )}
                </div>
                {price && price.original !== null && (
                  <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-full bg-gold px-3 py-1 font-ui text-xs font-bold uppercase tracking-wide text-noir-bg shadow-md">
                    −{price.pct}%
                  </span>
                )}
                {product.owned ? (
                  <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-gold px-3 py-1 font-ui text-xs font-bold uppercase tracking-wide text-noir-bg">
                    Ya lo tienes
                  </span>
                ) : product.isNew ? (
                  <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-gold-pale px-3 py-1 font-ui text-xs font-bold uppercase tracking-wide text-noir-bg">
                    Nuevo
                  </span>
                ) : null}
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
                      className="focus-ring flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#B8472A] px-5 py-2.5 text-center font-ui text-sm font-bold uppercase tracking-wide text-white transition hover:bg-[#9E3B22]"
                    >
                      {isCollection ? "Elegir diseño" : "Ver producto"}
                    </Link>
                  )}
                  {hasSample && !product.owned && (
                    <Link href={`${href}#muestra`} className={`${OUTLINE_BUTTON} border-[#E5A93C] bg-[#FBF1DB] text-[#1B2A4A] hover:bg-[#F5E2B5]`}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                        <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14" />
                      </svg>
                      Muestra gratis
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
}
