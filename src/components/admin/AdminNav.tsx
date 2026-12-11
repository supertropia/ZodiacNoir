"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

type Item = {
  href: string;
  label: string;
  icon: string;
  /** Qué hace, en una o dos frases (es lo que aparece al pasar el cursor). */
  desc: string;
  /** Palabras extra para el buscador (sin tildes da igual). */
  kw?: string;
  badge?: "lecturas";
  /** Enlace a otro sitio: se abre en una pestaña nueva. */
  external?: boolean;
};

// Acceso directo a Microsoft Clarity (mapas de calor y grabaciones). Si todavía no está cargado el identificador, abre la portada de Clarity.
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID;
const CLARITY_HREF = CLARITY_ID ? `https://clarity.microsoft.com/projects/view/${CLARITY_ID}/dashboard` : "https://clarity.microsoft.com";

type Group = { title: string; items: Item[] };

const GROUPS: Group[] = [
  {
    title: "Contenido del sitio",
    items: [
      { href: "/admin", label: "Artículos", icon: "📝", desc: "Crea, edita, programa y publica los artículos del blog. Aquí ves también cuántas visitas tiene cada uno.", kw: "blog publicar borrador notas" },
      { href: "/admin/signos", label: "Signos", icon: "♈", desc: "Completa la página de cada signo del zodíaco: portada, texto, video, preguntas frecuentes y SEO.", kw: "zodiaco horoscopo" },
      { href: "/admin/paginas", label: "Páginas y SEO", icon: "🔎", desc: "Lo que lee Google de cada página fija del sitio: título y descripción.", kw: "google seo posicionamiento" },
      { href: "/admin/novedad", label: "Novedad", icon: "📣", desc: "Un aviso destacado en la portada (por ejemplo, para anunciar un producto). Lo muestras u ocultas con un botón.", kw: "portada anuncio aviso" },
      { href: "/admin/siguiente-paso", label: "Siguiente paso", icon: "🧭", desc: "Elige qué producto se ofrece en el recuadro «Siguiente paso» que sale en los artículos y en los signos.", kw: "recomendar producto recuadro" },
      { href: "/admin/guia-muestra", label: "Adelantos de la guía", icon: "📖", desc: "Sube el adelanto gratuito de cada signo de la Guía Astrológica 2027.", kw: "guia 2027 muestra" },
      { href: "/admin/correcciones", label: "Corregir textos", icon: "🧹", desc: "Busca y corrige de una vez erratas y preguntas repetidas en lecturas, productos y membresías. Primero ves los cambios y después los guardas.", kw: "erratas corregir texto errores ortografia repetidos" },
      { href: "/admin/importar", label: "Importar", icon: "📥", desc: "Crea muchos artículos o productos de una vez subiendo una carpeta con tus Word, imágenes y PDF.", kw: "subir carpeta zip word masivo" },
    ],
  },
  {
    title: "Tienda y ofertas",
    items: [
      { href: "/admin/productos", label: "Productos", icon: "🛍️", desc: "Tus PDF y libros: precios, fotos, muestra gratis y el descuento que lleva cada uno.", kw: "pdf ebook libro precio descargable" },
      { href: "/admin/precios", label: "Precios", icon: "💲", desc: "Todos los precios en una sola tabla (e-books, imprimibles, lecturas y membresías): cámbialos, mira cómo quedan con descuento, promo y gift card, y descarga un Excel.", kw: "precio precios tabla maestra cambiar excel exportar dolares gift card" },
      { href: "/admin/categorias", label: "Categorías", icon: "🗂️", desc: "Ordena la tienda en categorías y subcategorías, y decide cuáles se ven.", kw: "ordenar tienda" },
      { href: "/admin/calendario", label: "Calendario de campañas", icon: "📅", desc: "Marca una casilla una semana antes de Black Friday, San Valentín, Navidad… y se encienden solos el diseño, el banner y los descuentos por categoría. Puedes detenerlos cuando quieras.", kw: "evento automatico black friday navidad san valentin descuento categoria vista previa detener" },
      { href: "/admin/campanas", label: "Campañas", icon: "🎉", desc: "Black Friday, Navidad y más: la plantilla de diseño de la tienda, el banner de arriba y los descuentos por porcentaje.", kw: "oferta descuento banner plantilla black friday navidad san valentin pascuas" },
      { href: "/admin/codigos", label: "Códigos de descuento", icon: "🏷️", desc: "Crea códigos cortos que la gente escribe al pagar (con fechas y máximo de usos) y el banner con código al final de los artículos.", kw: "cupon cupones promocion regalo descuento" },
      { href: "/admin/planes", label: "Membresías", icon: "💎", desc: "Los planes de membresía: precios y beneficios.", kw: "suscripcion plan miembros" },
    ],
  },
  {
    title: "Ventas y lecturas",
    items: [
      { href: "/admin/lecturas", label: "Lecturas", icon: "🔮", desc: "Los pedidos de cartas natales y revoluciones solares: entrégalas, reprograma, y ajusta servicios y condiciones.", kw: "carta natal revolucion solar pedidos entregar", badge: "lecturas" },
      { href: "/admin/ventas", label: "Ventas", icon: "💰", desc: "Todas las compras de productos, membresías y lecturas, con PayPal y Mercado Pago juntos.", kw: "compras ingresos dinero" },
      { href: "/admin/pagos", label: "Pagos", icon: "💳", desc: "Los medios de pago (Mercado Pago y PayPal) y quién los ve.", kw: "mercado pago paypal cobrar" },
    ],
  },
  {
    title: "Audiencia y difusión",
    items: [
      { href: "/admin/newsletter", label: "Newsletter", icon: "✉️", desc: "Escribe y envía el newsletter, y mira a tus suscriptores: de dónde vienen y quiénes llegaron por una muestra o un regalo.", kw: "correos suscriptores boletin muestra captados" },
      { href: "/admin/newsletter/imagenes", label: "Imágenes del newsletter", icon: "🖼️", desc: "Sube las imágenes de cada newsletter en su carpeta y copia los enlaces (o la lista completa) para quien arma el correo.", kw: "fotos imagenes correo carpeta enlaces hosting" },
      { href: "/admin/carritos", label: "El gran ojo del carrito", icon: "👀", desc: "Mira quién dejó productos en el carrito y qué correos recibió: un recordatorio amable a las 24 horas y, unos días después, un código personal de descuento.", kw: "carrito abandonado recordatorio correo seguimiento descuento" },
      { href: "/admin/seguimiento", label: "Seguimiento de interés", icon: "📬", desc: "Todas las personas que mostraron interés (muestra gratis, carrito, regalo) en una sola lista: qué producto las atrajo, de dónde llegaron, si se les envió el correo de seguimiento, si respondieron y si compraron.", kw: "interesados seguimiento correo respondio compro ventas perdidas muestra carrito regalo leads" },
      { href: "/admin/regalos", label: "Regalos gratis", icon: "🎁", desc: "Páginas de regalo (guías gratis) para captar correos desde redes, con seguimiento por campaña.", kw: "guia gratis captar correos luna llena" },
      { href: "/admin/enlaces", label: "Enlaces", icon: "🔗", desc: "Copia el enlace de cualquier página con la etiqueta de la red donde lo vas a compartir (Instagram, YouTube, TikTok…).", kw: "compartir redes utm seguimiento" },
      { href: "/admin/comunidad", label: "Comunidad", icon: "💬", desc: "Crea los temas del mes y modera lo que escribe la gente.", kw: "comentarios moderar foro" },
      { href: CLARITY_HREF, label: "Clarity", icon: "🔥", external: true, desc: "Abre Microsoft Clarity en otra pestaña: mapas de calor, grabaciones de visitas reales y dónde se frena la gente en la tienda. Entra con el correo empresarial de Zodiac Noir.", kw: "mapa de calor grabaciones comportamiento usuarios clics scroll microsoft" },
      { href: "/admin/estadisticas", label: "Estadísticas", icon: "📊", desc: "Las visitas del sitio: de dónde llegan y qué se lee más.", kw: "visitas trafico analitica" },
    ],
  },
  {
    title: "Ajustes del sitio",
    items: [
      { href: "/admin/visibilidad", label: "Visibilidad", icon: "👁️", desc: "Muestra, oculta o programa la apertura de cada página del sitio.", kw: "ocultar programar publicar pagina" },
      { href: "/", label: "Ver sitio", icon: "🌐", desc: "Abre tu sitio público tal como lo ve la gente.", kw: "web publica" },
    ],
  },
];

/** Cada bloque del menú tiene su color, para reconocerlo de un vistazo. */
const GROUP_COLORS: Record<string, string> = {
  "Contenido del sitio": "#7c5cd6",
  "Tienda y ofertas": "#e07b1f",
  "Ventas y lecturas": "#1f9d68",
  "Audiencia y difusión": "#2a82c8",
  "Ajustes del sitio": "#6b7385",
};

/** Frase corta que se ve siempre debajo del nombre de cada botón. */
const SHORT: Record<string, string> = {
  "/admin": "Blog y notas",
  "/admin/signos": "Los 12 signos",
  "/admin/paginas": "Google y SEO",
  "/admin/novedad": "Aviso en portada",
  "/admin/siguiente-paso": "Producto sugerido",
  "/admin/guia-muestra": "Guía 2027 gratis",
  "/admin/importar": "Subir en masa",
  "/admin/productos": "PDF y libros",
  "/admin/precios": "Todos los precios",
  "/admin/categorias": "Ordenar la tienda",
  "/admin/calendario": "Eventos automáticos",
  "/admin/campanas": "Banner y descuentos",
  "/admin/codigos": "Cupones",
  "/admin/planes": "Planes y precios",
  "/admin/lecturas": "Pedidos y servicios",
  "/admin/ventas": "Todas las compras",
  "/admin/pagos": "Mercado Pago y PayPal",
  "/admin/newsletter": "Correos y suscriptores",
  "/admin/newsletter/imagenes": "Fotos para el correo",
  "/admin/regalos": "Captar correos",
  "/admin/carritos": "Carritos y recordatorios",
  "/admin/enlaces": "Links con seguimiento",
  "/admin/comunidad": "Temas y comentarios",
  [CLARITY_HREF]: "Mapas de calor y grabaciones",
  "/admin/estadisticas": "Visitas",
  "/admin/visibilidad": "Mostrar u ocultar",
  "/": "Tu web pública",
};

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function isActive(pathname: string, href: string): boolean {
  if (href === "/" || href.startsWith("http")) return false;
  if (href === "/admin") return pathname === "/admin" || pathname.startsWith("/admin/articulos");
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Badge({ n }: { n: number }) {
  if (n <= 0) return null;
  return <span className="ml-1.5 rounded-full bg-gold px-2 py-0.5 text-xs font-medium text-noir-bg">{n}</span>;
}

function NavButton({ item, active, pending, color }: { item: Item; active: boolean; pending: number; color: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const [side, setSide] = useState<"center" | "left" | "right">("center");
  const tipId = `tip-${item.href.replace(/[^a-z0-9]/gi, "-")}`;

  // El globo se alinea para no quedar cortado en los bordes de la pantalla.
  const place = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const half = 130;
    const cx = r.left + r.width / 2;
    if (cx - half < 8) setSide("left");
    else if (cx + half > window.innerWidth - 8) setSide("right");
    else setSide("center");
  };

  const sideClass = side === "left" ? "left-0" : side === "right" ? "right-0" : "left-1/2 -translate-x-1/2";

  return (
    <div className="group relative" onMouseEnter={place} onFocus={place}>
      <Link
        ref={ref}
        href={item.href}
        {...(item.external ? { target: "_blank", rel: "noreferrer" } : {})}
        aria-describedby={tipId}
        aria-current={active ? "page" : undefined}
        style={{
          borderColor: color,
          backgroundColor: active ? color : `${color}14`,
        }}
        className={`focus-ring flex h-full items-center gap-3 rounded-2xl border-2 px-3 py-3 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
          active ? "text-white" : "text-gold-pale"
        }`}
      >
        <span
          aria-hidden="true"
          style={{ backgroundColor: active ? "rgba(255,255,255,0.25)" : `${color}2e` }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl leading-none"
        >
          {item.icon}
        </span>
        <span className="min-w-0">
          <span className="block font-ui text-[15px] font-semibold leading-tight">
            {item.label}
            {item.badge === "lecturas" && <Badge n={pending} />}
          </span>
          <span className={`mt-0.5 block font-ui text-xs leading-tight ${active ? "text-white/85" : "text-gold-dim"}`}>
            {SHORT[item.href] ?? ""}
          </span>
        </span>
      </Link>
      <span
        id={tipId}
        role="tooltip"
        className={`pointer-events-none absolute top-full z-50 mt-2 w-64 translate-y-1 rounded-xl border border-gold/50 bg-noir-bg px-3.5 py-2.5 font-ui text-xs leading-snug text-gold-pale opacity-0 shadow-xl transition duration-200 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 ${sideClass}`}
      >
        <strong className="mb-0.5 block text-sm text-gold-bright">{item.label}</strong>
        {item.desc}
      </span>
    </div>
  );
}

/**
 * Menú del panel: secciones agrupadas, con forma de botón. Al pasar el cursor (o con el teclado) cada botón muestra qué hace.
 * También tiene un buscador («descuento», «correos», «black friday»…) y una guía rápida con todas las descripciones juntas,
 * pensada para el celular, donde no existe «pasar el cursor».
 */
export function AdminNav({ pendingReadings }: { pendingReadings: number }) {
  const pathname = usePathname() ?? "";
  const [query, setQuery] = useState("");
  const [help, setHelp] = useState(false);

  const q = norm(query.trim());
  const matches = q
    ? GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title }))).filter((i) =>
        norm(`${i.label} ${i.desc} ${i.kw ?? ""} ${i.group}`).includes(q)
      )
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <label htmlFor="admin-search" className="sr-only">Buscar en el panel</label>
          <input
            id="admin-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value.slice(0, 60))}
            placeholder="¿Qué buscas? Ej.: descuento, correos, black friday…"
            autoComplete="off"
            className="w-full rounded-xl border border-gold/30 bg-transparent px-4 py-2.5 font-ui text-sm text-gold-pale placeholder:text-gold-dim/70 focus:border-gold focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setHelp((v) => !v)}
          aria-expanded={help}
          className="focus-ring rounded-xl border border-gold/40 px-4 py-2.5 font-ui text-sm text-gold hover:bg-gold/10"
        >
          {help ? "Cerrar la guía rápida" : "¿Qué hace cada sección?"}
        </button>
      </div>

      {q ? (
        <div className="rounded-2xl border border-gold/30 bg-noir-surface2/40 p-4">
          {matches.length === 0 ? (
            <p className="font-ui text-sm text-gold-dim">No encontré nada con «{query}». Prueba con otra palabra.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {matches.map((m) => (
                <li key={m.href}>
                  <Link
                    href={m.href}
                    {...(m.external ? { target: "_blank", rel: "noreferrer" } : {})}
                    onClick={() => setQuery("")}
                    className="focus-ring block rounded-xl border border-gold/30 bg-noir-bg/40 px-4 py-3 hover:border-gold hover:bg-gold/10"
                  >
                    <span className="font-ui text-sm font-medium text-gold-pale">
                      <span aria-hidden="true">{m.icon} </span>
                      {m.label}
                      {m.badge === "lecturas" && <Badge n={pendingReadings} />}
                    </span>
                    <span className="mt-0.5 block font-ui text-xs leading-snug text-gold-dim">{m.desc}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : help ? (
        <div className="grid gap-5 rounded-2xl border border-gold/30 bg-noir-surface2/40 p-5 sm:grid-cols-2">
          {GROUPS.map((g) => (
            <section key={g.title} aria-label={g.title}>
              <h2
                style={{ backgroundColor: GROUP_COLORS[g.title] ?? "#6b7385" }}
                className="inline-block rounded-full px-3 py-0.5 font-ui text-xs font-semibold uppercase tracking-widest2 text-white"
              >
                {g.title}
              </h2>
              <ul className="mt-2 space-y-2">
                {g.items.map((i) => (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      {...(i.external ? { target: "_blank", rel: "noreferrer" } : {})}
                      className="focus-ring block rounded-lg px-2 py-1.5 hover:bg-gold/10"
                    >
                      <span className="font-ui text-sm font-medium text-gold-pale">
                        <span aria-hidden="true">{i.icon} </span>
                        {i.label}
                      </span>
                      <span className="block font-ui text-xs leading-snug text-gold-dim">{i.desc}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <nav aria-label="Secciones del panel" className="space-y-5">
          {GROUPS.map((g) => {
            const color = GROUP_COLORS[g.title] ?? "#6b7385";
            return (
              <div key={g.title}>
                <p
                  style={{ backgroundColor: color }}
                  className="mb-2.5 inline-block rounded-full px-4 py-1 font-ui text-xs font-semibold uppercase tracking-widest2 text-white"
                >
                  {g.title}
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {g.items.map((i) => (
                    <NavButton key={i.href} item={i} active={isActive(pathname, i.href)} pending={pendingReadings} color={color} />
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
      )}
    </div>
  );
}
