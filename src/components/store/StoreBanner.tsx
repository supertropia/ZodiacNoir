import Link from "next/link";
import type { StoreBanner as StoreBannerData } from "@/lib/store-banner-shared";

/**
 * Banner de la parte de arriba de la tienda (se sube y se cambia desde Admin › Campañas).
 * La imagen se muestra completa, sin recortes. Si hay una imagen para celular, se usa en pantallas chicas.
 */
export function StoreBanner({ banner }: { banner: StoreBannerData }) {
  const alt = banner.alt || "Oferta de Zodiac Noir";
  const picture = (
    <picture>
      {banner.mobileImageUrl && <source media="(max-width: 639px)" srcSet={banner.mobileImageUrl} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={banner.imageUrl} alt={alt} className="block h-auto w-full" />
    </picture>
  );
  const frame = "block overflow-hidden rounded-2xl border border-gold/30 shadow-lg";
  const link = banner.linkUrl.trim();

  return (
    <div className="mb-8">
      {link ? (
        link.startsWith("/") ? (
          <Link href={link} className={`${frame} focus-ring`}>
            {picture}
          </Link>
        ) : (
          <a href={link} className={`${frame} focus-ring`}>
            {picture}
          </a>
        )
      ) : (
        <div className={frame}>{picture}</div>
      )}
    </div>
  );
}
