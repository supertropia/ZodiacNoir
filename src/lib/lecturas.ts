// Catálogo de las lecturas personalizadas de Zodiac Noir.
// Es el único lugar donde se definen los precios y los textos de cada lectura: la página
// /lecturas, la portada, los correos y el panel de administración leen de acá.
//
// Los precios se fijan en dólares (USD). Mercado Pago cobra en pesos, así que el monto en ARS
// se calcula en el momento de la compra (ver src/lib/exchange-rate.ts).

/** Plazo mínimo prometido, en días hábiles, desde que se confirma el pago. */
export const READING_DELIVERY_MIN_BUSINESS_DAYS = 10;

/**
 * Plazo máximo prometido, en días hábiles, desde que se confirma el pago. Es el que se usa como
 * fecha límite de entrega (deliverBy) de cada pedido y el que marca el atraso en el panel.
 */
export const READING_DELIVERY_MAX_BUSINESS_DAYS = 15;

/** Aclaración sobre los PDF que se ve bajo el botón de cada lectura cuando el servicio no tiene una propia (se edita desde el panel). */
export const READING_PDF_NOTE_DEFAULT =
  "La extensión del informe puede variar en cada caso, nunca siendo menor a 30 páginas.";

/** Cómo se escribe el plazo en los textos del sitio y de los correos. */
export const READING_DELIVERY_WINDOW = `${READING_DELIVERY_MIN_BUSINESS_DAYS} a ${READING_DELIVERY_MAX_BUSINESS_DAYS} días hábiles`;

/**
 * Suma días hábiles (lunes a viernes) a una fecha, contando en hora de Argentina (UTC-3, sin
 * horario de verano). Conserva la hora del día. No considera feriados nacionales.
 */
export function addBusinessDays(from: Date, days: number): Date {
  const OFFSET_MS = 3 * 3600 * 1000;
  const local = new Date(from.getTime() - OFFSET_MS); // los getUTC* leen la hora argentina
  let remaining = days;
  while (remaining > 0) {
    local.setUTCDate(local.getUTCDate() + 1);
    const dow = local.getUTCDay();
    if (dow !== 0 && dow !== 6) remaining--;
  }
  return new Date(local.getTime() + OFFSET_MS);
}

/** Identificador (slug) de un servicio. Los servicios se administran desde el panel, así que puede ser cualquiera. */
export type ReadingServiceKey = string;

/**
 * Qué datos pide el formulario de pedido de cada servicio:
 * - natal: los datos de nacimiento de una persona.
 * - solar: lo anterior + el año del cumpleaños y la ciudad donde estará ese día (revolución solar).
 * - synastry: los datos de dos personas (sinastría).
 * - year: lo del natal + el año que se quiere analizar (ventanas de oportunidad).
 */
export type ReadingFormType = "natal" | "solar" | "synastry" | "year";

export const READING_FORM_TYPES: { value: ReadingFormType; label: string; hint: string }[] = [
  { value: "natal", label: "Una persona (datos de nacimiento)", hint: "Para carta natal, carta dracónica y similares." },
  { value: "solar", label: "Una persona + año y ciudad del cumpleaños", hint: "Para la revolución solar." },
  { value: "synastry", label: "Dos personas (pareja, familia, socios)", hint: "Para sinastrías: se piden los datos de las dos personas." },
  { value: "year", label: "Una persona + año a analizar", hint: "Para informes de un año puntual, como las ventanas de oportunidad." },
];

export function isReadingFormType(value: unknown): value is ReadingFormType {
  return READING_FORM_TYPES.some((t) => t.value === value);
}

export type ReadingFaqItem = { question: string; answer: string };

export type ReadingService = {
  key: ReadingServiceKey;
  name: string;
  /** Texto corto sobre el nombre, en la tarjeta. */
  eyebrow: string;
  priceUsd: number;
  /** Una o dos frases que explican qué es. */
  summary: string;
  /** Descripción detallada. Los párrafos se separan con una línea en blanco. */
  description: string;
  /** Qué incluye. Cada línea es un punto de la lista. */
  includes: string[];
  /** Para quién es. */
  idealFor: string;
  /** Texto del botón de la tarjeta. */
  cta: string;
  formType: ReadingFormType;
  coverImage: string | null;
  coverImageAlt: string | null;
  /** Imágenes de muestra del servicio. */
  sampleImages: string[];
  /** Páginas del informe de ejemplo (la última se difumina con puntos suspensivos). */
  samplePages: string[];
  /** Preguntas frecuentes del servicio (se ven como segmentos desplegables). */
  faq: ReadingFaqItem[];
  /** Aclaraciones sobre los PDF (extensión del informe, etc.). Vacío: se usa READING_PDF_NOTE_DEFAULT. */
  pdfNote: string | null;
  /** PDF de ejemplo de la carta (diseño para imprimir). Vacío: no se muestra el botón. */
  chartPdf: string | null;
  // SEO (opcionales: si están vacíos se usan el nombre y el resumen)
  metaTitle: string | null;
  metaDescription: string | null;
  focusKeyword: string | null;
  tags: string[];
  published: boolean;
  sortOrder: number;
};

type DefaultService = Pick<
  ReadingService,
  "key" | "name" | "eyebrow" | "priceUsd" | "summary" | "description" | "includes" | "idealFor" | "cta" | "formType" | "faq"
> & { published: boolean };

/**
 * Servicios con los que arranca el sitio. Se cargan en la base de datos la primera vez que se abre
 * Admin › Lecturas › Servicios; desde ahí se editan, se ordenan y se agregan más sin tocar el código.
 * Los tres últimos arrancan ocultos, con precios provisorios: revísalos y publícalos.
 */
export const DEFAULT_READING_SERVICES: DefaultService[] = [
  {
    key: "carta-natal",
    name: "Carta natal arquetípica",
    eyebrow: "Tu mapa interior",
    priceUsd: 35,
    summary:
      "Una lectura en profundidad de tu carta de nacimiento desde la astrología humanista y la psicología junguiana: quién eres, qué te mueve y qué te pide integrar.",
    description:
      "Tu carta natal es una fotografía simbólica del cielo en el momento exacto en que naciste. No dice qué te va a pasar: describe cómo estás hecho, qué te mueve, dónde fluyes con facilidad y dónde la vida te pide trabajo interior.\n\nEsta lectura la escribo para ti, desde la astrología humanista y la psicología junguiana. Los planetas y los signos se leen como arquetipos, es decir, como modos de ser que todos llevamos dentro y que cada persona vive a su manera.\n\nRecibes un informe en PDF, ilustrado con tu carta, con un lenguaje cercano y sin jerga innecesaria, pensado para releerlo en distintos momentos de tu vida.",
    includes: [
      "Tu carta natal ilustrada, con planetas, signos, casas y aspectos principales",
      "Sol, Luna y Ascendente: los tres pilares de tu identidad, leídos como arquetipos",
      "Elementos y modalidades: tu temperamento y cómo recuperas energía",
      "Las casas como escenarios de vida: vocación, vínculos, hogar y recursos",
      "Sombra e integración: Quirón, Plutón y los Nodos lunares como mapa de crecimiento",
      "Un apartado dedicado al área que elijas profundizar",
      "Preguntas de reflexión para llevar la lectura a tu vida cotidiana",
    ],
    idealFor: "Para quien empieza con la astrología o quiere una mirada profunda y honesta de sí mismo.",
    cta: "Pedir mi carta natal",
    formType: "natal",
    faq: [
      { question: "¿Qué datos necesito?", answer: "Tu fecha, tu hora y tu ciudad de nacimiento. La hora exacta suele figurar en el acta o certificado de nacimiento." },
      { question: "¿Y si no conozco mi hora de nacimiento?", answer: "Puedes pedirla igual. Sin la hora no se calculan el Ascendente ni las casas, así que la lectura se centra en los planetas en los signos y en sus aspectos." },
      { question: "¿Cuánto tarda y cómo la recibo?", answer: `La recibes en PDF por correo en un plazo de ${READING_DELIVERY_WINDOW} desde la confirmación del pago.` },
    ],
    published: true,
  },
  {
    key: "revolucion-solar",
    name: "Revolución solar",
    eyebrow: "Tu año, de cumpleaños a cumpleaños",
    priceUsd: 65,
    summary:
      "La revolución solar es la carta del instante en que el Sol vuelve a su posición exacta de nacimiento. Es el mapa simbólico del año que comienza en tu cumpleaños.",
    description:
      "Una vez al año, el Sol regresa al grado exacto donde estaba cuando naciste. La carta de ese instante se llama revolución solar y funciona como un mapa simbólico del año que empieza en tu cumpleaños: qué temas se activan, qué pide atención y qué ciclos se cruzan con tu carta natal.\n\nSe calcula para el lugar donde estarás el día de tu cumpleaños, por eso te pido esa ciudad al hacer el pedido.\n\nEl informe te ayuda a ordenar el año en etapas, entender su clima emocional y aprovechar mejor los momentos de impulso, pausa y revisión.",
    includes: [
      "Tu carta de revolución solar ilustrada, calculada para el lugar donde estarás en tu cumpleaños",
      "El tema central del año: Ascendente de la revolución y casa donde cae el Sol",
      "Cómo dialoga el año con tu carta natal: planetas angulares y aspectos entre ambas cartas",
      "El clima emocional y relacional del año: la Luna y Venus de la revolución",
      "Los tránsitos clave de los próximos doce meses: eclipses, retrogradaciones y ciclos que tocan tu carta",
      "Un calendario del año con momentos de impulso, pausa y revisión",
      "Un apartado dedicado al área que elijas profundizar",
    ],
    idealFor: "Para quien quiere orientarse en su próximo año, antes o después de su cumpleaños.",
    cta: "Pedir mi revolución solar",
    formType: "solar",
    faq: [
      { question: "¿Qué es una revolución solar?", answer: "Es la carta del momento en que el Sol vuelve al lugar exacto donde estaba cuando naciste. La astrología la usa como un mapa del año que comienza en tu cumpleaños." },
      { question: "¿Por qué piden la ciudad donde estaré en mi cumpleaños?", answer: "Porque la revolución solar cambia según el lugar donde estés ese día. El Ascendente y las casas dependen de la ubicación." },
      { question: "¿Predice lo que va a pasar?", answer: "No. Ofrece un lenguaje simbólico para entender tendencias y decidir mejor qué hacer con ellas. No anuncia sucesos ni reemplaza el consejo médico, psicológico o legal." },
    ],
    published: true,
  },
  {
    key: "sinastria",
    name: "Sinastría",
    eyebrow: "Cómo dialogan dos cartas",
    priceUsd: 55,
    summary:
      "La comparación de dos cartas natales para entender cómo se encuentran, qué se potencian y qué se tensionan dos personas: pareja, familia, amistad o socios.",
    description:
      "La sinastría es el arte de poner dos cartas natales frente a frente. No dice si una relación \"funciona\" o \"no funciona\": muestra dónde dos personas se reconocen, dónde se estimulan y dónde chocan, para que puedan comprenderse mejor.\n\nSe analizan los aspectos entre los planetas de ambas cartas, las casas donde cae cada persona en la carta de la otra y la carta compuesta, que describe el vínculo como si fuera un tercer ser.\n\nPara pedirla necesito los datos de nacimiento de las dos personas. Es importante que ambas estén de acuerdo en compartirlos.",
    includes: [
      "Las dos cartas natales ilustradas, una junto a la otra",
      "Los aspectos principales entre los planetas de ambas personas",
      "Dónde cae cada persona en la carta de la otra (casas superpuestas)",
      "La carta compuesta: el carácter del vínculo en sí mismo",
      "Fortalezas, desafíos y recursos para la convivencia o el trabajo en común",
      "Preguntas de reflexión para conversar entre ambos",
    ],
    idealFor: "Para parejas, familias, amistades y socios que quieren entenderse mejor.",
    cta: "Pedir mi sinastría",
    formType: "synastry",
    faq: [
      { question: "¿Qué datos necesito de la otra persona?", answer: "Su nombre, fecha, hora y ciudad de nacimiento. Si no conoces su hora, la sinastría se hace igual, sin las casas ni el Ascendente de esa persona." },
      { question: "¿Tiene que saberlo la otra persona?", answer: "Sí. Los datos de nacimiento son personales: pide siempre su consentimiento antes de compartirlos." },
      { question: "¿Me dirá si la relación va a durar?", answer: "No. La sinastría muestra la dinámica entre dos personas, no el futuro de la relación. Lo que ocurra depende de lo que cada uno haga con lo que ve." },
    ],
    published: false,
  },
  {
    key: "carta-draconica",
    name: "Carta dracónica",
    eyebrow: "Tu alma y tu propósito",
    priceUsd: 40,
    summary:
      "Una carta derivada de tu carta natal que se lee como el mapa del alma: tu propósito, tus talentos de fondo y aquello que viniste a desarrollar.",
    description:
      "La carta dracónica se construye a partir de tu carta natal, pero tomando como punto de partida el Nodo Norte de la Luna en lugar del Aries tropical. El resultado es una segunda carta que la tradición astrológica asocia con la dimensión más profunda de la persona: el alma, el propósito y las motivaciones de fondo.\n\nSe lee en diálogo con la carta natal. La natal muestra cómo te presentas y cómo vives; la dracónica sugiere para qué, qué hay detrás.\n\nEs una lectura para quien ya conoce su carta natal y quiere ir un paso más hacia adentro.",
    includes: [
      "Tu carta dracónica ilustrada",
      "Tus planetas dracónicos y su relación con tu carta natal",
      "Las conjunciones entre ambas cartas: dónde se alinean alma y personalidad",
      "El Ascendente dracónico y el tema central de tu propósito",
      "Pistas para integrar lo que descubres en tu vida cotidiana",
    ],
    idealFor: "Para quien ya conoce su carta natal y busca una mirada más profunda sobre su propósito.",
    cta: "Pedir mi carta dracónica",
    formType: "natal",
    faq: [
      { question: "¿En qué se diferencia de la carta natal?", answer: "La natal describe tu personalidad y tu vida. La dracónica se lee como el mapa del alma: el propósito y las motivaciones de fondo. Funcionan mejor juntas." },
      { question: "¿Necesito la hora de nacimiento?", answer: "Es muy recomendable: el Ascendente dracónico depende de ella. Sin hora, la lectura se centra en los planetas." },
      { question: "¿Es una técnica tradicional?", answer: "Es una técnica de la astrología moderna que algunas escuelas usan como complemento. La presento como un lenguaje simbólico, no como una verdad cerrada." },
    ],
    published: false,
  },
  {
    key: "ventanas-de-oportunidad",
    name: "Ventanas de oportunidad del año",
    eyebrow: "Cuándo actuar, cuándo esperar",
    priceUsd: 45,
    summary:
      "Un informe que ordena tu año en momentos favorables para actuar, pausar o revisar, según los tránsitos que tocan tu carta natal.",
    description:
      "Cada año tiene momentos más fértiles para empezar algo, para cerrar ciclos o para detenerse a revisar. Este informe recorre los tránsitos de los planetas lentos y los eclipses sobre tu carta natal para señalar esas ventanas, mes a mes.\n\nNo es una predicción: es un calendario simbólico que te ayuda a elegir mejor cuándo mover cada ficha, en trabajo, vínculos, dinero, salud o proyectos personales.\n\nEl informe cubre el año que elijas al hacer el pedido.",
    includes: [
      "Un calendario del año con las ventanas de impulso, pausa y revisión",
      "Los tránsitos más importantes sobre tu carta natal, explicados en lenguaje simple",
      "Eclipses y retrogradaciones que te tocan personalmente",
      "Recomendaciones por área: trabajo, vínculos, dinero y proyectos",
      "Un resumen de una página para tener a mano durante todo el año",
    ],
    idealFor: "Para quien quiere planificar su año con más conciencia del momento.",
    cta: "Pedir mis ventanas del año",
    formType: "year",
    faq: [
      { question: "¿Qué año cubre?", answer: "El año que elijas al hacer el pedido, de enero a diciembre." },
      { question: "¿Es lo mismo que la revolución solar?", answer: "No. La revolución solar se centra en el año de cumpleaños a cumpleaños y en una carta propia. Las ventanas de oportunidad se centran en los tránsitos del calendario sobre tu carta natal." },
      { question: "¿Puedo pedirla y la revolución solar juntas?", answer: "Sí. Se complementan: una da el tema del año y la otra los momentos para actuar." },
    ],
    published: false,
  },
];

/** Máximo de temas que la persona puede marcar al pedir su lectura. */
export const READING_FOCUS_MAX = 3;

/**
 * Temas que la persona puede marcar al pedir su lectura (hasta READING_FOCUS_MAX, opcionales).
 * Son los mismos catorce temas del programa con el que se redactan los informes.
 * El orden es el de lectura por filas: la pantalla los muestra en dos columnas.
 */
export const READING_FOCUS_OPTIONS: { value: string; label: string }[] = [
  { value: "amor", label: "Amor y pareja" },
  { value: "amistades", label: "Amistades y vínculos con otras personas" },
  { value: "trabajo", label: "Trabajo y vocación" },
  { value: "dinero", label: "Dinero y recursos" },
  { value: "familia", label: "Familia y raíces" },
  { value: "hogar-viajes", label: "Hogar, mudanzas y viajes" },
  { value: "proposito", label: "Propósito y rumbo de vida" },
  { value: "emociones", label: "Emociones y bienestar interior" },
  { value: "autoestima", label: "Autoestima y confianza" },
  { value: "crisis", label: "Crisis, duelo y transformación" },
  { value: "estudio", label: "Estudio y aprendizaje" },
  { value: "cuerpo", label: "Cuerpo, energía y cuidado" },
  { value: "patrones", label: "Patrones que se repiten" },
  { value: "creatividad", label: "Creatividad y expresión" },
];

/** Valores del formulario anterior (un solo área). Solo sirven para mostrar los pedidos viejos. */
const LEGACY_FOCUS_LABELS: Record<string, string> = {
  general: "Una visión general, sin un tema en particular",
  vocacion: "Vocación, trabajo y propósito",
  vinculos: "Vínculos y pareja",
  sombra: "Sombra y crecimiento personal",
  transicion: "Una etapa de cambio o de crisis",
  hogar: "Hogar, familia y raíces",
};

/** Los temas se guardan en un solo texto, separados por comas (por ejemplo "trabajo,dinero"). Vacío = ninguno. */
export function parseFocus(value: string | null | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

/** Temas escritos para leer, separados por comas. Sin temas marcados, lo aclara. */
export function getFocusLabel(value: string): string {
  const values = parseFocus(value);
  if (values.length === 0) return "Ninguno marcado (se eligen según su consulta)";
  return values
    .map((v) => READING_FOCUS_OPTIONS.find((o) => o.value === v)?.label ?? LEGACY_FOCUS_LABELS[v] ?? v)
    .join(", ");
}

export type BirthTimeMode = "exact" | "approx" | "unknown";

export const BIRTH_TIME_OPTIONS: { value: BirthTimeMode; label: string; hint: string }[] = [
  { value: "exact", label: "Exacta", hint: "La conozco por mi acta o certificado de nacimiento" },
  { value: "approx", label: "Aproximada", hint: "Sé más o menos a qué hora nací" },
  { value: "unknown", label: "No la conozco", hint: "Haremos la lectura sin Ascendente ni casas" },
];

export function getBirthTimeLabel(mode: string, time: string | null): string {
  if (mode === "unknown" || !time) return "No la conoce";
  return mode === "approx" ? `${time} (aproximada)` : `${time} (exacta)`;
}

/** Estados de un pedido, con su etiqueta para el panel de administración. */
export const READING_STATUS_LABELS: Record<string, string> = {
  pending: "Esperando el pago",
  paid: "Pagado · por entregar",
  delivered: "Entregado",
  refunded: "Devuelto",
  cancelled: "No iniciado",
};

export function formatUsd(amount: number): string {
  return `USD ${amount.toLocaleString("es-AR")}`;
}

export function formatArs(amount: number): string {
  return `ARS ${amount.toLocaleString("es-AR")}`;
}

/** Fecha y hora en horario de Argentina, por ejemplo "jueves, 22 de octubre de 2026, 08:30". */
export function formatArgentinaDateTime(date: Date): string {
  return date.toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** Fecha AAAA-MM-DD escrita como "5 de marzo de 1990", sin corrimientos por zona horaria. */
export function formatBirthDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-AR", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
