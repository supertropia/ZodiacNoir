// Textos y datos de apoyo de la portada.
// Todos los textos fijos de la portada están acá, juntos, para encontrarlos fácil.
// (Más adelante se podrán editar desde el panel de administración.)

import { eventTime, formatEventDateLong, formatEventTime, sortedEvents, type CosmicEvent } from "@/data/events";
import { READING_DELIVERY_WINDOW } from "@/lib/lecturas";

export const HOME_TEXTS = {
  heroEyebrow: "Zodiac Noir · Astrología",
  heroTitle: "El cielo como espejo",
  heroSubtitle:
    "Astrología humanista y arteterapia para quienes quieren entender sus ciclos y conocerse mejor. Recibes una guía para leer el año con calma y un newsletter gratis cada viernes.",
  heroCtaPrimary: "Ver la Guía Astrológica 2027",
  heroCtaPrimaryNoGuide: "Ver la tienda",
  heroCtaSecondary: "Recibir el newsletter gratis",
  heroNewsletterLink: "¿Qué es el newsletter?",

  formatPhysicalTitle: "Libro físico",
  formatPhysicalText: "Disponible en Amazon.",
  formatDigitalTitle: "Versión digital",
  formatDigitalText: "Se descarga desde la tienda para leer en tu tablet o celular.",

  starEyebrow: "Guía del año · Producto estrella",
  starText:
    "El año explicado signo por signo y mes a mes. 311 páginas para leer con calma y volver a ellas cada mes, como una herramienta de reflexión y autoconocimiento.",
  starCta: "Quiero mi guía",
  starNote: "Descarga inmediata · PDF para leer en tu celular o tablet",
  starIncludesTitle: "Qué incluye",
  starIncludes: [
    "311 páginas con el año explicado signo por signo y mes a mes",
    "PDF de descarga inmediata desde la tienda",
    "Para leer con calma y volver a ella cada mes",
    "Una mirada humanista: la astrología como herramienta de reflexión, no como predicción garantizada",
  ],
  starHelp: "¿Encontraste un error o tuviste un problema con la descarga? Escríbenos desde Contacto y lo resolvemos.",
  starHelpLink: "Ir a Contacto",
  starProofTitle: "Lo que dicen quienes ya la tienen",

  booksTitle: "Más libros y ebooks",
  booksNote: "Físico en Amazon · digital en la tienda",
  booksAll: "Ver todos los productos",

  calendarEyebrow: "Próximo evento cósmico",
  calendarListLabel: "Próximos eventos · toca uno para verlo",
  calendarFormLabel: "Recibe los eventos de la semana en tu correo",
  calendarFormButton: "Suscribirme al newsletter",
  calendarFormNote:
    "Al suscribirte, recibes el newsletter de Zodiac Noir cada viernes, con los eventos astrológicos de la semana siguiente. Puedes darte de baja cuando quieras.",

  lecturasEyebrow: "Lecturas personalizadas",
  lecturasTitle: "Pide tu lectura personalizada",
  lecturasText: `Recibe el informe personalizado de tu carta natal, escrito por Zodiac Noir, en formato PDF descargable por correo, en ${READING_DELIVERY_WINDOW}.`,
  lecturasLink: "Ver todas las lecturas",
  lecturasChecks: ["Entrega en PDF por correo", "Pago en pesos al dólar del día"],
  lecturasMemberCheck: "Miembros: descuento en lecturas",

  comunidadTitle: "Comunidad Zodiac Noir",
  comunidadText:
    "Un espacio para mirar el cielo juntos y trabajar lo que nos mueve. Cada mes, un tema, un ejercicio guiado y un lugar para compartir tu proceso.",
  comunidadFeature1Title: "Comparte tus procesos creativos, vivencias y pensamientos con otros miembros",
  comunidadFeature1Text:
    "Un espacio seguro para relacionarte con otras personas desde la astrología y la arteterapia, desde el respeto. Conoce y comparte con personas que tienen tus mismos intereses.",
  comunidadFeature2Title: "Un tema cada mes",
  comunidadFeature2Text: "Se abre el día 1 con el tema del mes. Doce temas para recorrer el año.",
  comunidadCta: "Quiero entrar a la comunidad",
  comunidadNote: "La comunidad es parte de la membresía.",

  joinEyebrow: "Súmate a Zodiac Noir",
  joinTitle: "Dos formas de acompañar el cielo",
  newsletterChip: "Gratis",
  newsletterTitle: "Newsletter de los viernes",
  newsletterText:
    "Cada semana, un resumen del cielo: los eventos de la semana siguiente, un artículo y novedades de la tienda. Gratis, directo a tu correo.",
  newsletterButton: "Suscribirme gratis",
  newsletterNote: "Sin costo · puedes darte de baja cuando quieras.",
  // Regalo de bienvenida: solo se muestra cuando hay al menos un adelanto cargado en Admin › Adelantos de la guía.
  giftChip: "Regalo de bienvenida",
  giftTitle: "Recibe un adelanto de tu signo",
  giftText:
    "Suscríbete al newsletter de los viernes y te enviamos gratis las primeras páginas de tu signo en la Guía Astrológica 2027, para que veas cómo es antes de decidir.",
  giftButton: "Quiero mi adelanto gratis",
  memberChip: "Para miembros",
  memberTitle: "Membresía",
  memberText: "Todo lo del newsletter, más los artículos exclusivos para miembros.",
  memberCta: "Quiero ser miembro",
  soon: "Próximamente",

  blogTitle: "Lo último del blog",
  blogLink: "Ver todo el blog →",
  blogInviteGuide: "Lleva este tema a todo tu año con la Guía Astrológica 2027",
};

/** Beneficios de la membresía en la portada: solo promete lo que hoy está disponible; el resto dice «Próximamente». */
export function memberBullets(opts: {
  communityLive: boolean;
  readingsLive: boolean;
  storeDiscountPct: number;
  readingsDiscountPct: number;
}): string[] {
  const list = ["Acceso completo al contenido exclusivo para miembros", "El newsletter incluido"];
  // Lo que todavía no está disponible no se anuncia: aparece solo cuando ya funciona.
  if (opts.communityLive) list.push("Acceso a la Comunidad Zodiac Noir");
  if (opts.storeDiscountPct > 0) list.push(`${opts.storeDiscountPct} % de descuento en la tienda`);
  if (opts.readingsDiscountPct > 0 && opts.readingsLive) {
    list.push(`${opts.readingsDiscountPct} % de descuento en lecturas personalizadas`);
  }
  return list;
}

/**
 * Acorta un título largo para la tarjeta de la portada sin cortarlo a la mitad:
 * primero busca un corte natural (dos puntos, guion largo, barra) y si no hay, corta en una palabra y agrega «…».
 */
export function shortTitle(title: string, max = 56): string {
  const t = title.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const seps = [": ", " — ", " – ", " | ", " - ", "? ", ". "];
  for (const s of seps) {
    const i = t.indexOf(s);
    if (i >= 18 && i <= max) return (s === "? " ? t.slice(0, i + 1) : t.slice(0, i)).trim();
  }
  const cut = t.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  const base = space >= 20 ? cut.slice(0, space) : t.slice(0, max);
  return `${base.replace(/[\s,;:\-–—]+$/, "")}…`;
}

// ---------- Imágenes de la portada (están en la carpeta public/portada) ----------

export const GUIA_POSTER = "/portada/guia-2027-vertical.jpg";

const EV = "/portada/eventos";

const CREDIT_QUIRON =
  "Quirón captado por el Telescopio Espacial Hubble, viéndose como un núcleo rodeado de actividad de gas y polvo. Fuente: Space";
const CREDIT_NEPTUNO = "Neptuno capturado por la sonda Voyager 2 de la NASA en 1989. Fuente: NASA Science";

function plain(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export type EventVisual = { src: string; credit: string };

/** Foto que acompaña a cada evento, según su tipo y su título. Si no hay una apropiada, devuelve null. */
export function eventVisual(event: Pick<CosmicEvent, "type" | "title">): EventVisual | null {
  const t = plain(event.title);
  if (event.type === "eclipse-solar") return { src: `${EV}/eclipse-solar.jpg`, credit: "" };
  if (event.type === "eclipse-lunar") return { src: `${EV}/eclipse-lunar.jpg`, credit: "" };
  if (event.type === "luna-nueva") return { src: `${EV}/luna-nueva.jpg`, credit: "" };
  if (event.type === "luna-llena") return { src: `${EV}/luna.jpg`, credit: "" };
  if (t.includes("quiron")) return { src: `${EV}/quiron.jpg`, credit: CREDIT_QUIRON };
  if (t.includes("neptuno")) return { src: `${EV}/neptuno.jpg`, credit: CREDIT_NEPTUNO };
  const planets = ["jupiter", "saturno", "mercurio", "venus", "marte", "urano", "pluton"];
  for (const planet of planets) {
    if (t.includes(planet)) return { src: `${EV}/${planet}.jpg`, credit: "" };
  }
  if (event.type === "estacion") return { src: `${EV}/sol.jpg`, credit: "" };
  return null;
}

/** Imagen de las tarjetas de lecturas cuando el servicio no tiene una propia cargada en el panel. */
export function readingImage(key: string): string | null {
  const map: Record<string, string> = {
    "carta-natal": `${EV}/luna.jpg`,
    "revolucion-solar": `${EV}/sol.jpg`,
    "ventanas-de-oportunidad": `${EV}/jupiter.jpg`,
    sinastria: `${EV}/venus.jpg`,
    "carta-draconica": `${EV}/luna-nueva.jpg`,
  };
  return map[key] ?? null;
}

// ---------- Calendario de la portada ----------

export type HomeEventItem = {
  utc: string;
  title: string;
  short: string;
  dateLabel: string;
  description: string;
  img: string | null;
  credit: string;
};

function shortLabel(event: CosmicEvent): string {
  if (event.type === "luna-nueva") return "Luna nueva";
  if (event.type === "luna-llena") return "Luna llena";
  if (event.type === "eclipse-solar") return "Eclipse solar";
  if (event.type === "eclipse-lunar") return "Eclipse lunar";
  return event.title.split(" ")[0];
}

/** Los próximos eventos (los que todavía no pasaron), listos para mostrar. */
export function buildHomeEvents(now: Date = new Date(), count = 8): HomeEventItem[] {
  return sortedEvents()
    .filter((e) => eventTime(e) >= now.getTime())
    .slice(0, count)
    .map((e) => {
      const visual = eventVisual(e);
      return {
        utc: e.utc,
        title: e.title,
        short: shortLabel(e),
        dateLabel: `${formatEventDateLong(e)} · ${formatEventTime(e)}`,
        description: e.description,
        img: visual?.src ?? null,
        credit: visual?.credit ?? "",
      };
    });
}
