// Textos SEO de partida para las páginas fijas del sitio (portada, blog, tienda, signos…).
// Se usan SOLO cuando en el panel (Admin › Páginas y SEO) no se completó ese dato:
// lo que escribas en el panel siempre tiene prioridad sobre estos textos.
// No incluye imagen para compartir: esa la eliges tú en el panel.

import { signs } from "@/data/signs";

export type PageSeoDefault = {
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  tags: string[];
};

const FIXED: Record<string, PageSeoDefault> = {
  portada: {
    focusKeyword: "astrología y tarot",
    metaTitle: "Zodiac Noir: astrología y tarot con mirada humanista",
    metaDescription:
      "Astrología y tarot con enfoque humanista: lunaciones, eclipses, tránsitos planetarios y guías de los doce signos, escritos por personas.",
    tags: ["astrología", "tarot", "lunaciones", "eclipses", "tránsitos planetarios", "signos del zodiaco"],
  },
  blog: {
    focusKeyword: "blog de astrología",
    metaTitle: "Blog de astrología: tránsitos, lunaciones y tarot",
    metaDescription:
      "Blog de astrología de Zodiac Noir: tránsitos planetarios, lunas nuevas y llenas, eclipses, aspectos y psicología astrológica, explicados con claridad.",
    tags: ["blog de astrología", "tránsitos planetarios", "lunaciones", "eclipses", "tarot"],
  },
  tienda: {
    focusKeyword: "ebooks de astrología",
    metaTitle: "Ebooks de astrología, calendarios y agendas 2027",
    metaDescription:
      "Ebooks de astrología, calendarios, agendas e imprimibles 2027 para entender los tránsitos y planificar tu año con el cielo como guía.",
    tags: ["ebooks de astrología", "calendario astrológico 2027", "agenda astrológica", "imprimibles", "libros de astrología"],
  },
  efemerides: {
    focusKeyword: "efemérides astrológicas",
    metaTitle: "Efemérides astrológicas: lunaciones, eclipses y más",
    metaDescription:
      "Efemérides astrológicas con las fechas de lunas nuevas y llenas, eclipses, retrogradaciones y aspectos planetarios hasta diciembre de 2027.",
    tags: ["efemérides astrológicas", "calendario lunar", "eclipses", "retrogradaciones", "lunas nuevas y llenas"],
  },
  membresia: {
    focusKeyword: "membresía de astrología",
    metaTitle: "Membresía de astrología: artículos exclusivos",
    metaDescription:
      "Suma la membresía de astrología de Zodiac Noir: artículos exclusivos y acceso a los tránsitos de la semana para seguir los ciclos del cielo.",
    tags: ["membresía de astrología", "artículos exclusivos", "tránsitos de la semana", "Zodiac Noir Plus"],
  },
  lecturas: {
    focusKeyword: "lecturas astrológicas",
    metaTitle: "Lecturas astrológicas personalizadas · Zodiac Noir",
    metaDescription:
      "Lecturas astrológicas personalizadas: carta natal arquetípica y revolución solar, con enfoque humanista y junguiano y un informe en PDF.",
    tags: ["lecturas astrológicas", "carta natal", "revolución solar", "astrología junguiana", "astrología humanista"],
  },
  "sobre-nosotros": {
    focusKeyword: "astróloga humanista",
    metaTitle: "Quién soy: astróloga humanista y junguiana",
    metaDescription:
      "Quién escribe en Zodiac Noir: una astróloga humanista y junguiana con formación en counseling, psicología, tarot y arteterapia, y cómo trabajo.",
    tags: ["astróloga humanista", "astrología junguiana", "tarot", "arteterapia", "Zodiac Noir"],
  },
  contacto: {
    focusKeyword: "contacto Zodiac Noir",
    metaTitle: "Contacto Zodiac Noir: consultas, prensa y soporte",
    metaDescription:
      "Contacto con Zodiac Noir para consultas, prensa, colaboraciones o soporte con tu compra, tu membresía o tus lecturas astrológicas.",
    tags: ["contacto Zodiac Noir", "consultas de astrología", "soporte", "colaboraciones"],
  },
  newsletter: {
    focusKeyword: "newsletter de astrología",
    metaTitle: "Newsletter de astrología · Zodiac Noir",
    metaDescription:
      "Suscríbete al newsletter de astrología de Zodiac Noir: lunaciones, tránsitos y novedades directo en tu correo, sin spam y con baja cuando quieras.",
    tags: ["newsletter de astrología", "suscripción", "lunaciones", "tránsitos planetarios"],
  },
  signos: {
    focusKeyword: "los doce signos del zodiaco",
    metaTitle: "Los doce signos del zodiaco: elemento y regente",
    metaDescription:
      "Los doce signos del zodiaco con su elemento, modalidad, regente y perfil: de Aries a Piscis, una guía para conocer cada signo con calma.",
    tags: ["signos del zodiaco", "los doce signos", "elementos", "modalidades", "planetas regentes"],
  },
};

const MODALITY_TEXT: Record<string, string> = { Cardinal: "cardinal", Fijo: "fija", Mutable: "mutable" };

function signDefault(s: (typeof signs)[number]): PageSeoDefault {
  return {
    focusKeyword: `signo de ${s.name}`,
    metaTitle: `Signo de ${s.name}: fechas, elemento y regente`,
    metaDescription: `Signo de ${s.name} (${s.dates}): elemento ${s.element}, modalidad ${MODALITY_TEXT[s.modality] ?? s.modality.toLowerCase()} y regente ${s.ruler}. ${s.summary}`,
    tags: [`signo de ${s.name}`, `${s.name} astrología`, `${s.name} características`, `regente ${s.ruler}`],
  };
}

/** Clave de página (la misma que usa el panel) → texto SEO de partida. */
export const PAGE_SEO_DEFAULTS: Record<string, PageSeoDefault> = {
  ...FIXED,
  ...Object.fromEntries(signs.map((s) => [`signo-${s.slug}`, signDefault(s)])),
};
