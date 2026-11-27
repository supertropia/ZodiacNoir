import { prisma, safeQuery } from "@/lib/prisma";
import { discountStatus } from "@/lib/campaign-discount";
import { getStoreBanner } from "@/lib/store-banner";
import { getStoreThemeSetting, isThemeSettingLive } from "@/lib/store-theme-settings";
import { CampaignThemePicker } from "@/components/admin/CampaignThemePicker";
import { StoreBannerAdmin } from "@/components/admin/StoreBannerAdmin";
import { DiscountsManager, type DiscountItem, type ProductItem } from "@/components/admin/DiscountsManager";

export const metadata = { title: "Campañas · Panel" };
export const dynamic = "force-dynamic";

export default async function AdminCampaignsPage() {
  const [themeSetting, banner, discountRows, productRows] = await Promise.all([
    getStoreThemeSetting(),
    getStoreBanner(),
    safeQuery(() => prisma.discount.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { products: true } } } })),
    safeQuery(() =>
      prisma.product.findMany({
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, variantLabel: true, parentId: true, isCollection: true, published: true, priceUsd: true, discountId: true },
      })
    ),
  ]);

  const { enabled, ...bannerContent } = banner;

  const discounts: DiscountItem[] = discountRows.map((d) => ({
    id: d.id,
    name: d.name,
    percent: d.percent,
    active: d.active,
    startsAt: d.startsAt ? d.startsAt.toISOString() : null,
    endsAt: d.endsAt ? d.endsAt.toISOString() : null,
    status: discountStatus(d),
    productCount: d._count.products,
  }));
  const products: ProductItem[] = productRows;

  return (
    <div className="space-y-14">
      <header>
        <h1 className="font-display text-3xl text-gold-pale">Campañas de la tienda</h1>
        <p className="mt-2 max-w-3xl font-body text-lg text-gold-pale/85">
          Todo lo que cambia en la tienda según la ocasión (Black Friday, Navidad, San Valentín, Pascuas…) está acá, en tres pasos que puedes
          usar juntos o por separado: la plantilla de diseño, el banner y los descuentos.
        </p>
        <p className="mt-3 max-w-3xl rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 font-ui text-sm text-gold-pale">
          ¿Quieres que todo esto se encienda y se apague solo en cada fecha, sin subir imágenes ni entrar producto por producto?{" "}
          <a href="/admin/calendario" className="underline decoration-gold decoration-2 underline-offset-4">Usa el Calendario de campañas →</a>
        </p>
      </header>

      <section aria-labelledby="camp-plantilla">
        <h2 id="camp-plantilla" className="font-display text-2xl text-gold-pale">1. Plantilla de diseño</h2>
        <p className="mb-5 mt-1 max-w-3xl font-ui text-sm text-gold-dim">
          Cambia los colores, el fondo y los adornos de toda la tienda. Los botones de Mercado Pago y PayPal siempre conservan los colores de su marca.
        </p>
        <CampaignThemePicker setting={themeSetting} liveNow={isThemeSettingLive(themeSetting)} />
      </section>

      <section aria-labelledby="camp-banner">
        <h2 id="camp-banner" className="font-display text-2xl text-gold-pale">2. Banner de la tienda</h2>
        <p className="mb-5 mt-1 max-w-3xl font-ui text-sm text-gold-dim">
          Una imagen grande arriba de la tienda. La cambias cuando quieras, y la ocultas con un botón cuando termina la campaña.
        </p>
        <StoreBannerAdmin enabled={enabled} initial={bannerContent} />
      </section>

      <section aria-labelledby="camp-descuentos">
        <h2 id="camp-descuentos" className="font-display text-2xl text-gold-pale">3. Descuentos</h2>
        <p className="mb-5 mt-1 max-w-3xl font-ui text-sm text-gold-dim">
          Se aplican solo al PDF que se compra en la tienda (Mercado Pago y PayPal), con el mismo precio en las dos formas de pago. No afectan los
          precios de Amazon, las lecturas ni las membresías. Si la persona es miembro, su descuento de miembro se suma al de la campaña.
        </p>
        <DiscountsManager discounts={discounts} products={products} />
      </section>
    </div>
  );
}
