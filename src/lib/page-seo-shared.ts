// SEO de las páginas fijas del sitio (portada, blog, tienda, signos…).
// Este archivo no usa la base de datos, así que lo pueden importar tanto el panel como el servidor.

import { signs } from "@/data/signs";
import { SEO_LIMITS, normalizeForMatch, parseTags, type SeoCheck } from "@/lib/seo";

export type SeoPageGroup = "Páginas" | "Los doce signos";

export type SeoPage = {
  key: string;
  label: string;
  /** Dirección pública de la página. */
  path: string;
  group: SeoPageGroup;
  /** Título que usa hoy la página si no se completa nada en el panel. */
  currentTitle: string;
  /** Descripción que usa hoy la página si no se completa nada en el panel. */
  currentDescription: string;
};

const FIXED_PAGES: SeoPage[] = [
  {
    key: "portada",
    label: "Portada",
    path: "/",
    group: "Páginas",
    currentTitle: "Zodiac Noir — Astrología revelada",
    currentDescription:
      "Astrología, tarot y psicología astrológica escritos por personas para personas: lunaciones, eclipses, aspectos planetarios y guías de los doce signos.",
  },
  {
    key: "blog",
    label: "Blog",
    path: "/blog",
    group: "Páginas",
    currentTitle: "Blog",
    currentDescription: "El blog de Zodiac Noir: astrología, tarot, tránsitos semanales y psicología astrológica.",
  },
  {
    key: "tienda",
    label: "Tienda",
    path: "/tienda",
    group: "Páginas",
    currentTitle: "Tienda",
    currentDescription: "Ebooks y material de astrología de Zodiac Noir.",
  },
  {
    key: "efemerides",
    label: "Efemérides",
    path: "/efemerides",
    group: "Páginas",
    currentTitle: "Efemérides",
    currentDescription: "Calendario de lunaciones, eclipses y retrogradaciones planetarias.",
  },
  {
    key: "membresia",
    label: "Membresía",
    path: "/membresia",
    group: "Páginas",
    currentTitle: "Membresía",
    currentDescription: "Sumate a Zodiac Noir Plus: artículos exclusivos y acceso a los tránsitos de la semana.",
  },
  {
    key: "lecturas",
    label: "Lecturas (página general)",
    path: "/lecturas",
    group: "Páginas",
    currentTitle: "Lecturas",
    currentDescription: "Lecturas astrológicas personalizadas de Zodiac Noir.",
  },
  {
    key: "sobre-nosotros",
    label: "Sobre nosotros",
    path: "/sobre-nosotros",
    group: "Páginas",
    currentTitle: "Sobre nosotros",
    currentDescription:
      "Astrología humanista, tarot y psicología simbólica: quién escribe en Zodiac Noir y cómo trabaja el contenido.",
  },
  {
    key: "contacto",
    label: "Contacto",
    path: "/contacto",
    group: "Páginas",
    currentTitle: "Contacto",
    currentDescription: "Escribinos por consultas, prensa, colaboraciones o soporte con tu compra o membresía.",
  },
  {
    key: "newsletter",
    label: "Newsletter",
    path: "/newsletter",
    group: "Páginas",
    currentTitle: "Newsletter semanal",
    currentDescription: "Suscríbete al Newsletter semanal de Zodiac Noir: un correo cada viernes, sin spam.",
  },
  {
    key: "signos",
    label: "Los doce signos (índice)",
    path: "/signos",
    group: "Páginas",
    currentTitle: "Los doce signos",
    currentDescription: "Elemento, modalidad, regente y perfil de cada uno de los doce signos del zodiaco.",
  },
];

const SIGN_PAGES: SeoPage[] = signs.map((s) => ({
  key: `signo-${s.slug}`,
  label: s.name,
  path: `/signos/${s.slug}`,
  group: "Los doce signos",
  currentTitle: s.name,
  currentDescription: s.summary,
}));

export const SEO_PAGES: SeoPage[] = [...FIXED_PAGES, ...SIGN_PAGES];

export function getSeoPage(key: string): SeoPage | undefined {
  return SEO_PAGES.find((p) => p.key === key);
}

/** Lo que se guarda en la base de datos para cada página. */
export type PageSeoStored = {
  metaTitle: string | null;
  metaDescription: string | null;
  focusKeyword: string | null;
  tags: string[];
  shareImage: string | null;
  shareImageAlt: string | null;
};

export const EMPTY_PAGE_SEO: PageSeoStored = {
  metaTitle: null,
  metaDescription: null,
  focusKeyword: null,
  tags: [],
  shareImage: null,
  shareImageAlt: null,
};

/** Lo que maneja el formulario (todo texto). */
export type PageSeoValues = {
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  tags: string;
  shareImage: string;
  shareImageAlt: string;
};

export function storedToValues(stored: PageSeoStored): PageSeoValues {
  return {
    metaTitle: stored.metaTitle ?? "",
    metaDescription: stored.metaDescription ?? "",
    focusKeyword: stored.focusKeyword ?? "",
    tags: stored.tags.join(", "),
    shareImage: stored.shareImage ?? "",
    shareImageAlt: stored.shareImageAlt ?? "",
  };
}

// Palabras vacías que no cuentan al comparar una búsqueda con un texto.
const STOPWORDS = new Set([
  "de", "del", "la", "las", "el", "los", "y", "e", "o", "u", "en", "a", "al", "un", "una", "unos", "unas",
  "que", "para", "con", "por", "se", "su", "sus", "lo", "es",
]);

function wordsOf(text: string): string[] {
  return normalizeForMatch(text)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOPWORDS.has(w));
}

function missingKeywordWords(text: string, keyword: string): string[] {
  const have = new Set(wordsOf(text));
  const missing: string[] = [];
  for (const original of keyword.trim().split(/\s+/)) {
    const [normalized] = wordsOf(original);
    if (normalized && !have.has(normalized) && !missing.includes(original)) missing.push(original);
  }
  return missing;
}

/** Título que se muestra en Google: el propio si se completó; si no, el actual con la marca al final. */
export function effectivePageTitle(page: SeoPage, values: Pick<PageSeoValues, "metaTitle">): string {
  const own = values.metaTitle.trim();
  if (own) return own;
  return page.key === "portada" ? page.currentTitle : `${page.currentTitle} · Zodiac Noir`;
}

export function effectivePageDescription(page: SeoPage, values: Pick<PageSeoValues, "metaDescription">): string {
  return values.metaDescription.trim() || page.currentDescription;
}

/** Lista de control SEO de una página (se recalcula en vivo en el panel). */
export function analyzePageSeo(page: SeoPage, values: PageSeoValues): SeoCheck[] {
  const checks: SeoCheck[] = [];
  const keyword = normalizeForMatch(values.focusKeyword);
  const title = effectivePageTitle(page, values);
  const description = effectivePageDescription(page, values);

  if (!keyword) {
    checks.push({
      id: "keyword",
      label: "Palabra clave principal",
      status: "todo",
      hint: "Escribe la búsqueda que quieres posicionar (por ejemplo: «signo de Aries») para activar el resto de los controles.",
    });
  } else {
    checks.push({ id: "keyword", label: "Palabra clave principal definida", status: "ok" });
    const titleMissing = missingKeywordWords(title, values.focusKeyword);
    checks.push({
      id: "kw-meta-title",
      label: "Está en el título que ve Google",
      status: titleMissing.length === 0 ? "ok" : "warn",
      hint: titleMissing.length === 0 ? undefined : `Falta: ${titleMissing.join(", ")}.`,
    });
    const descMissing = missingKeywordWords(description, values.focusKeyword);
    checks.push({
      id: "kw-meta-description",
      label: "Está en la descripción que ve Google",
      status: descMissing.length === 0 ? "ok" : "warn",
      hint: descMissing.length === 0 ? undefined : `Falta: ${descMissing.join(", ")}.`,
    });
  }

  const ownTitle = values.metaTitle.trim();
  checks.push({
    id: "meta-title-length",
    label: ownTitle ? `Título SEO: ${ownTitle.length} caracteres` : "Título SEO propio",
    status: !ownTitle ? "todo" : ownTitle.length <= SEO_LIMITS.metaTitleIdeal ? "ok" : "warn",
    hint: !ownTitle
      ? "Hoy se usa el título genérico de la página. Escribe uno propio que empiece con la búsqueda principal."
      : ownTitle.length > SEO_LIMITS.metaTitleIdeal
        ? `Pasa de ${SEO_LIMITS.metaTitleIdeal}: Google lo va a cortar con «…».`
        : undefined,
  });

  const ownDescription = values.metaDescription.trim();
  checks.push({
    id: "meta-description-length",
    label: ownDescription ? `Descripción SEO: ${ownDescription.length} caracteres` : "Descripción SEO propia",
    status: !ownDescription
      ? "todo"
      : ownDescription.length >= SEO_LIMITS.metaDescriptionMin && ownDescription.length <= SEO_LIMITS.metaDescriptionIdeal
        ? "ok"
        : "warn",
    hint: !ownDescription
      ? "Hoy se usa la descripción genérica de la página. Escribe una propia de 120 a 155 caracteres."
      : ownDescription.length > SEO_LIMITS.metaDescriptionIdeal
        ? `Pasa de ${SEO_LIMITS.metaDescriptionIdeal}: Google la va a cortar.`
        : ownDescription.length < SEO_LIMITS.metaDescriptionMin
          ? `Es corta: aprovecha hasta ${SEO_LIMITS.metaDescriptionIdeal} caracteres para convencer de hacer clic.`
          : undefined,
  });

  const tagCount = parseTags(values.tags).length;
  checks.push({
    id: "tags",
    label: `Etiquetas: ${tagCount}`,
    status: tagCount >= 3 ? "ok" : "warn",
    hint: tagCount >= 3 ? undefined : "Agrega al menos 3 etiquetas separadas por comas.",
  });

  if (!values.shareImage.trim()) {
    checks.push({
      id: "cover",
      label: "Imagen para compartir",
      status: "warn",
      hint: "Sin imagen, la página se comparte en WhatsApp y redes sin vista previa. Mide ideal 1200 × 630 px.",
    });
  } else {
    checks.push({
      id: "cover-alt",
      label: "Texto alternativo de la imagen",
      status: values.shareImageAlt.trim() ? "ok" : "warn",
      hint: values.shareImageAlt.trim() ? undefined : "Describe la imagen con palabras reales.",
    });
  }

  return checks;
}

/** Cuántos controles están en orden (para el estado de la lista de páginas). */
export function summarizePageSeo(page: SeoPage, stored: PageSeoStored | undefined) {
  const values = storedToValues(stored ?? EMPTY_PAGE_SEO);
  const checks = analyzePageSeo(page, values);
  const ok = checks.filter((c) => c.status === "ok").length;
  const hasAny = Boolean(
    stored && (stored.metaTitle || stored.metaDescription || stored.focusKeyword || stored.tags.length || stored.shareImage)
  );
  return { ok, total: checks.length, complete: ok === checks.length, hasAny };
}
