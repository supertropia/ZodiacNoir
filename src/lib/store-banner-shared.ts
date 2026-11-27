// Datos del banner de la tienda. Este archivo no usa la base de datos, así que lo pueden importar tanto el panel como la tienda.

export type StoreBannerContent = {
  /** Imagen principal (computadora y tablet). Recomendado: 1600 × 500 px. */
  imageUrl: string;
  /** Imagen para celular (opcional). Recomendado: 800 × 600 px. Si falta, se usa la principal. */
  mobileImageUrl: string;
  /** Texto alternativo: lo leen los lectores de pantalla y Google. */
  alt: string;
  /** A dónde lleva al tocar el banner (opcional). Puede ser una dirección completa o una ruta como /tienda/mi-producto. */
  linkUrl: string;
};

export type StoreBanner = StoreBannerContent & {
  /** true = visible en la tienda. */
  enabled: boolean;
};

export const EMPTY_BANNER: StoreBanner = { enabled: false, imageUrl: "", mobileImageUrl: "", alt: "", linkUrl: "" };

export const BANNER_LIMITS = { alt: 160, link: 500 } as const;
