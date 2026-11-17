// Contenido ampliado de los signos (formato de artículo): tipos, estado de publicación y datos estructurados.
// Este archivo no usa la base de datos, así que lo pueden importar tanto el panel como el servidor.

import { getPublicationStatus, type PublicationStatus } from "@/lib/publication";
import type { FaqItem } from "@/lib/seo";

/** Lo que maneja el formulario del panel (todo texto, salvo los números y las casillas). */
export type SignFormValues = {
  title: string;
  excerpt: string;
  content: string;
  coverImage: string;
  coverImagePosX: number;
  coverImagePosY: number;
  coverImageAlt: string;
  featuredProductId: string;
  videoUrl: string;
  isPremium: boolean;
  published: boolean;
  // Llega como texto ISO desde el servidor y, dentro del formulario, se maneja como valor de <input type="datetime-local">.
  publishedAt: string;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  // Etiquetas separadas por coma (el servidor las convierte en lista).
  tags: string;
  faq: FaqItem[];
};

export const EMPTY_SIGN_FORM: SignFormValues = {
  title: "",
  excerpt: "",
  content: "",
  coverImage: "",
  coverImagePosX: 50,
  coverImagePosY: 50,
  coverImageAlt: "",
  featuredProductId: "",
  videoUrl: "",
  isPremium: false,
  published: false,
  publishedAt: "",
  metaTitle: "",
  metaDescription: "",
  focusKeyword: "",
  tags: "",
  faq: [],
};

export type SignContentStatus = "empty" | PublicationStatus;

/**
 * Estado de un signo en el panel:
 *  - "empty": todavía no tiene contenido propio (la web muestra la ficha simple).
 *  - "draft": hay contenido guardado pero sin publicar (la web sigue mostrando la ficha simple).
 *  - "scheduled": se publicará solo en la fecha elegida.
 *  - "published": la web ya muestra el contenido ampliado.
 */
export function getSignContentStatus(
  row: { published: boolean; publishedAt: Date | null } | null | undefined,
  now: Date = new Date()
): SignContentStatus {
  if (!row) return "empty";
  return getPublicationStatus(row, now);
}

type SignJsonLdInput = {
  siteUrl: string;
  url: string;
  signName: string;
  title: string;
  description: string;
  image: string | null;
  datePublished: Date;
  dateModified: Date;
  keywords: string[];
  wordCount: number;
  isPremium: boolean;
  faq: FaqItem[];
};

/** Datos estructurados (JSON-LD) de la página de un signo con contenido ampliado. */
export function buildSignJsonLd(input: SignJsonLdInput) {
  const brand = { "@type": "Organization", name: "Zodiac Noir", url: input.siteUrl };

  const article: Record<string, unknown> = {
    "@type": "Article",
    "@id": `${input.url}#article`,
    mainEntityOfPage: { "@type": "WebPage", "@id": input.url },
    headline: input.title.length > 110 ? `${input.title.slice(0, 107).trimEnd()}…` : input.title,
    description: input.description,
    image: input.image ? [input.image] : undefined,
    datePublished: input.datePublished.toISOString(),
    dateModified: input.dateModified.toISOString(),
    author: brand,
    publisher: brand,
    inLanguage: "es",
    articleSection: "Los doce signos",
    about: input.signName,
    keywords: input.keywords.length > 0 ? input.keywords.join(", ") : undefined,
    wordCount: input.wordCount > 0 ? input.wordCount : undefined,
    isAccessibleForFree: !input.isPremium,
  };

  const breadcrumbs = {
    "@type": "BreadcrumbList",
    "@id": `${input.url}#breadcrumbs`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: `${input.siteUrl}/` },
      { "@type": "ListItem", position: 2, name: "Los doce signos", item: `${input.siteUrl}/signos` },
      { "@type": "ListItem", position: 3, name: input.signName, item: input.url },
    ],
  };

  const graph: Record<string, unknown>[] = [article, breadcrumbs];

  // Las preguntas frecuentes solo se declaran si el lector las puede ver en la página.
  if (input.faq.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${input.url}#faq`,
      mainEntity: input.faq.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}
