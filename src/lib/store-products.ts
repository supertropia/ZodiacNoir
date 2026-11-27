// Datos de un producto de la tienda tal como los necesita la pantalla pública.
// Lo usan /tienda (listado), /tienda/categoria/[slug] y /tienda/[slug] (página propia de cada producto).

import type { Product } from "@prisma/client";
import { hasPurchased } from "@/lib/membership";
import { buildCheckoutUrl } from "@/lib/lemonsqueezy";
import { parseFaq, type FaqItem } from "@/lib/seo";
import { estimateArs } from "@/lib/pricing";
import type { PaypalVisibility } from "@/lib/paypal-access";
import { looksLikeHtml } from "@/lib/html-text";
import { sanitizeArticleHtml } from "@/lib/sanitize-html";
import { combineDiscountPct, discountedUsd, type MemberDiscountView } from "@/lib/discount-math";
import { pickLiveDiscount, type LiveDiscount } from "@/lib/campaign-discount";
import { eventPctForProduct, loadActiveEvent, type ActiveEvent } from "@/lib/campaign-event";

export type ContentHighlight = { title: string; description: string };
export type Testimonial = { name: string; stars: number; text: string; shared: number };

export type ProductViewModel = {
  id: string;
  slug: string;
  title: string;
  description: string;
  priceLabel: string;
  priceArs: number | null;
  /** Precio en dólares: es el que se publica. Si está vacío (productos viejos) se usa priceArs. */
  priceUsd: number | null;
  /** "book" (libro / e-book) o "pdf" (material PDF descargable). Dato antiguo: hoy manda la categoría. */
  kind: string;
  /** Precio en pesos al dólar blue de hoy (más el margen); null si no hay cotización. */
  priceArsEstimate: number | null;
  /** Descuento para miembros en la tienda (null si no hay descuento configurado). */
  memberDiscount: MemberDiscountView | null;
  /** La persona inició sesión (para el código de descuento: si no, se le pide el correo). */
  loggedIn: boolean;
  /** Descuento de campaña vigente (Black Friday, Navidad…); null si el producto no tiene ninguno ahora. */
  campaign: { name: string; pct: number; startsAt: string | null; endsAt: string | null } | null;
  /** Porcentaje total que paga ESTA persona ahora: campaña + descuento de miembro (solo si ya es miembro). 0 = precio de lista. */
  appliedPct: number;
  /** Precio final en dólares que paga esta persona ahora (igual a priceUsd si no hay descuento). */
  finalPriceUsd: number | null;
  /** Precio final en pesos (al dólar de hoy) con todos los descuentos aplicados; null si no hay cotización o precio. */
  finalPriceArsEstimate: number | null;
  /** Quién ve el botón de PayPal: nadie ("hidden"), solo la administración ("preview") o todos ("public"). */
  paypal: PaypalVisibility;
  amazonKindleUrl: string | null;
  amazonKindlePrice: string | null;
  amazonPaperbackUrl: string | null;
  amazonPaperbackPrice: string | null;
  coverImage: string | null;
  coverImagePosition: number;
  coverImageAlt: string | null;
  heroImage: string | null;
  heroImagePosition: number;
  galleryImages: string[];
  contentHighlights: ContentHighlight[];
  testimonials: Testimonial[];
  faq: FaqItem[];
  audienceText: string | null;
  salesCount: number | null;
  owned: boolean;
  fileUrl: string | null;
  /** Video de presentación (público, lo ve cualquier visitante). */
  videoUrl: string | null;
  /** Tiene PDF de muestra gratis. La dirección del PDF nunca se publica: la muestra llega solo por correo. */
  hasSample: boolean;
  checkoutUrl: string | null;
  /** Categoría (o subcategoría) en la que se muestra. */
  categoryId: string | null;
  /** true = producto principal con varios diseños: lo que se compra son sus diseños. */
  isCollection: boolean;
  /** Nombre corto del diseño (solo en los diseños de una colección). */
  variantLabel: string | null;
  /** Se cargó hace menos de 30 días. */
  isNew: boolean;
  /** Diseños publicados de la colección (vacío en un producto común). */
  designs: ProductViewModel[];
};

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

const NEW_PRODUCT_DAYS = 30;

export async function toProductViewModel(
  product: Product,
  email: string | null,
  redirectPath = "/tienda?compra=1",
  extras: {
    fxRate?: number | null;
    paypal?: PaypalVisibility;
    discount?: MemberDiscountView | null;
    /** Descuentos de campaña vigentes ahora (ver loadLiveDiscounts). */
    liveDiscounts?: Map<string, LiveDiscount>;
    /** Descuento de la colección: lo usa un diseño que no tiene uno propio. */
    inheritedDiscountId?: string | null;
    /** Evento del calendario vigente. Si no se indica, se busca solo; null = ninguno (o vista previa sin evento). */
    event?: ActiveEvent | null;
    /** Categoría de la colección: la usa un diseño que no tiene una propia. */
    inheritedCategory?: { categoryId: string | null; kind: string };
  } = {},
  designs: Product[] = []
): Promise<ProductViewModel> {
  const designModels = await Promise.all(
    designs.map((design) =>
      toProductViewModel(design, email, redirectPath, {
        ...extras,
        inheritedDiscountId: product.discountId,
        inheritedCategory: { categoryId: product.categoryId, kind: product.kind },
      }))
  );
  // En una colección, "ya lo tienes" significa que ya compraste alguno de sus diseños.
  const owned = designModels.length > 0 ? designModels.some((d) => d.owned) : await hasPurchased(email, product.id);
  const checkoutUrl = buildCheckoutUrl(product.lemonVariantId, {
    email: email ?? undefined,
    redirectPath,
  });
  const discount = extras.discount && extras.discount.pct > 0 ? extras.discount : null;
  // Descuento de campaña: el del producto o, si es un diseño sin descuento propio, el de su colección.
  const liveCampaign = extras.liveDiscounts
    ? pickLiveDiscount(extras.liveDiscounts, product.discountId, extras.inheritedDiscountId)
    : null;
  const hasUsd = Boolean(product.priceUsd && product.priceUsd > 0);
  // Si el producto no tiene descuento propio vigente, le toca el del evento encendido en el calendario (según su categoría).
  const event = extras.event !== undefined ? extras.event : hasUsd && !liveCampaign ? await loadActiveEvent() : null;
  const eventPct =
    hasUsd && !liveCampaign && event
      ? eventPctForProduct(event, {
          categoryId: product.categoryId ?? extras.inheritedCategory?.categoryId ?? null,
          kind: product.categoryId || !extras.inheritedCategory ? product.kind : extras.inheritedCategory.kind,
        })
      : 0;
  const campaign =
    hasUsd && liveCampaign
      ? { name: liveCampaign.name, pct: liveCampaign.pct, startsAt: liveCampaign.startsAt, endsAt: liveCampaign.endsAt }
      : eventPct > 0 && event
        ? { name: event.name, pct: eventPct, startsAt: event.startsAt, endsAt: event.endsAt }
        : null;
  // Es la misma cuenta que hace el servidor al cobrar (Mercado Pago y PayPal): lo que se ve es lo que se paga.
  const appliedPct = hasUsd ? combineDiscountPct(campaign?.pct ?? 0, discount?.isMember ? discount.pct : 0) : 0;
  const finalPriceUsd = hasUsd ? (appliedPct > 0 ? discountedUsd(product.priceUsd!, appliedPct) : product.priceUsd!) : null;
  const finalPriceArsEstimate = estimateArs(finalPriceUsd, extras.fxRate);
  const ageMs = Date.now() - new Date(product.createdAt).getTime();

  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    // Si la descripción viene del editor visual (HTML), se limpia otra vez acá antes de mostrarla.
    description: looksLikeHtml(product.description) ? sanitizeArticleHtml(product.description) : product.description,
    priceLabel: product.priceLabel,
    priceArs: product.priceArs,
    priceUsd: product.priceUsd,
    kind: product.kind,
    priceArsEstimate: estimateArs(product.priceUsd, extras.fxRate),
    memberDiscount: discount,
    loggedIn: Boolean(email),
    campaign,
    appliedPct,
    finalPriceUsd,
    finalPriceArsEstimate,
    paypal: extras.paypal ?? "hidden",
    amazonKindleUrl: product.amazonKindleUrl,
    amazonKindlePrice: product.amazonKindlePrice,
    amazonPaperbackUrl: product.amazonPaperbackUrl,
    amazonPaperbackPrice: product.amazonPaperbackPrice,
    coverImage: product.coverImage,
    coverImagePosition: product.coverImagePosition ?? 50,
    coverImageAlt: product.coverImageAlt,
    heroImage: product.heroImage,
    heroImagePosition: product.heroImagePosition ?? 50,
    galleryImages: asArray<string>(product.galleryImages),
    contentHighlights: asArray<ContentHighlight>(product.contentHighlights),
    testimonials: asArray<Testimonial>(product.testimonials),
    faq: parseFaq(product.faq),
    audienceText: product.audienceText,
    salesCount: product.salesCount,
    owned,
    // El PDF solo se entrega a quien ya lo compró.
    fileUrl: designModels.length > 0 ? null : owned ? product.fileUrl : null,
    videoUrl: product.videoUrl,
    hasSample: designModels.length > 0 ? designModels.some((d) => d.hasSample) || Boolean(product.sampleUrl) : Boolean(product.sampleUrl),
    checkoutUrl,
    categoryId: product.categoryId,
    isCollection: product.isCollection,
    variantLabel: product.variantLabel,
    isNew: ageMs >= 0 && ageMs < NEW_PRODUCT_DAYS * 24 * 60 * 60 * 1000,
    designs: designModels,
  };
}
