import { prisma, safeQuery } from "@/lib/prisma";
import { viewDayKey, viewDayKeyDaysAgo } from "@/lib/views";
import { sourceLabel } from "@/lib/traffic-sources";
import { countryName } from "@/lib/countries";
import { BUY_METHODS } from "@/lib/buy-clicks";
import { CTA_LABELS, READING_CTA_KINDS, readingCtaName } from "@/lib/home-cta";
import type { Cell, SheetSpec } from "@/lib/stats-export-xlsx";

/**
 * Junta todas las estadísticas del sitio en hojas listas para el Excel de «Descargar estadísticas».
 * Usa los mismos contadores que ya ve el panel (no inventa ni estima nada). Cada bloque se lee por separado:
 * si uno falla, el archivo se arma igual y la hoja Resumen avisa cuál no se pudo leer.
 * No incluye correos ni datos de personas: solo números y títulos.
 */

/** Tope de filas de la hoja «Visitas por día» (Excel admite más de un millón; esto sobra para años de uso). */
const DAILY_ROWS_LIMIT = 100000;

type Stats = { today: number; last7: number; last30: number; total: number };
type Cuts = { today: string; from7: string; from30: string };

function emptyStats(): Stats {
  return { today: 0, last7: 0, last30: 0, total: 0 };
}

function addTo(map: Map<string, Stats>, key: string, day: string, amount: number, cuts: Cuts) {
  const s = map.get(key) ?? emptyStats();
  s.total += amount;
  if (day >= cuts.from30) s.last30 += amount;
  if (day >= cuts.from7) s.last7 += amount;
  if (day === cuts.today) s.today += amount;
  map.set(key, s);
}

function sumPrefix(map: Map<string, Stats>, prefix: string): Stats {
  const out = emptyStats();
  Array.from(map.entries()).forEach(([key, s]) => {
    if (!key.startsWith(prefix)) return;
    out.today += s.today;
    out.last7 += s.last7;
    out.last30 += s.last30;
    out.total += s.total;
  });
  return out;
}

function getStats(map: Map<string, Stats>, key: string): Stats {
  return map.get(key) ?? emptyStats();
}

function dayOf(date: Date | null | undefined): string {
  return date ? viewDayKey(date) : "";
}

function ratio(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null;
}

const STATIC_PAGE_NAMES: Record<string, string> = {
  "/": "Página principal",
  "/tienda": "Tienda (portada)",
  "/blog": "Blog (listado)",
  "/membresia": "Membresía",
  "/efemerides": "Efemérides",
  "/signos": "Signos (listado)",
  "/lecturas": "Lecturas",
  "/lecturas/gracias": "Lecturas: pedido confirmado",
  "/comunidad": "Comunidad",
  "/newsletter": "Newsletter",
  "/sobre-nosotros": "Quién soy",
  "/contacto": "Contacto",
  "/privacidad": "Privacidad",
  "/terminos": "Términos",
  otras: "Otras páginas",
};

export async function loadStatsSheets(origin: string, now: Date = new Date()): Promise<SheetSpec[]> {
  const cuts: Cuts = { today: viewDayKey(now), from7: viewDayKeyDaysAgo(6, now), from30: viewDayKeyDaysAgo(29, now) };
  const since30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const warnings: string[] = [];
  const firstDays: { label: string; day: string }[] = [];
  const summary: Cell[][] = [];

  async function load<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await safeQuery(fn);
    } catch (error) {
      console.error(`No se pudo leer «${label}» para el Excel de estadísticas:`, error);
      warnings.push(label);
      return fallback;
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Lecturas de la base
  // ---------------------------------------------------------------------------------------------
  const storeRows = await load("visitas de la tienda y clics", () => prisma.storeView.findMany({ select: { target: true, day: true, views: true } }), []);
  const articleViewRows = await load("vistas de artículos", () => prisma.articleView.findMany({ select: { articleId: true, day: true, views: true } }), []);
  const articles = await load(
    "artículos",
    () =>
      prisma.article.findMany({
        select: { id: true, slug: true, title: true, category: true, published: true, publishedAt: true, isPremium: true },
      }),
    []
  );
  const products = await load(
    "productos",
    () =>
      prisma.product.findMany({
        select: { id: true, slug: true, title: true, kind: true, priceUsd: true, published: true, parentId: true, isCollection: true, sampleUrl: true },
      }),
    []
  );
  const paidAll = await load("compras", () => prisma.purchase.groupBy({ by: ["productId"], where: { status: "paid" }, _count: { _all: true } }), []);
  const paid30 = await load(
    "compras de los últimos 30 días",
    () => prisma.purchase.groupBy({ by: ["productId"], where: { status: "paid", createdAt: { gte: since30 } }, _count: { _all: true } }),
    []
  );
  const samples = await load(
    "muestras gratis",
    () =>
      prisma.sampleRequest.findMany({
        select: {
          productId: true,
          productTitle: true,
          requestCount: true,
          createdAt: true,
          sampleSentAt: true,
          followUpSentAt: true,
          followUpSkipped: true,
        },
      }),
    []
  );
  const subscribers = await load(
    "suscriptores",
    () => prisma.subscriber.findMany({ select: { source: true, createdAt: true, unsubscribedAt: true } }),
    []
  );
  const shortLinks = await load("enlaces cortos", () => prisma.shortLink.findMany({ orderBy: { clicks: "desc" } }), []);
  const pageViews = await load(
    "visitas por día",
    () =>
      prisma.pageView.findMany({
        select: { day: true, path: true, source: true, campaign: true, views: true, entries: true },
        orderBy: { day: "desc" },
      }),
    []
  );
  const countryRows = await load(
    "visitas por país",
    () => prisma.pageViewCountry.findMany({ select: { day: true, country: true, views: true, entries: true } }),
    []
  );
  const readingServices = await load(
    "servicios de lecturas",
    () => prisma.readingService.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { slug: true, name: true } }),
    []
  );
  const readingPaid = await load(
    "pedidos de lecturas pagados",
    () => prisma.readingOrder.findMany({ where: { paidAt: { not: null }, isTest: false }, select: { service: true } }),
    []
  );

  // ---------------------------------------------------------------------------------------------
  // Contadores diarios resumidos (hoy, 7 días, 30 días y total)
  // ---------------------------------------------------------------------------------------------
  const store = new Map<string, Stats>();
  storeRows.forEach((r) => addTo(store, r.target, r.day, r.views, cuts));
  const articleStats = new Map<string, Stats>();
  articleViewRows.forEach((r) => addTo(articleStats, r.articleId, r.day, r.views, cuts));

  const minDay = (days: string[]) => days.reduce((min, d) => (min === "" || d < min ? d : min), "");
  firstDays.push({ label: "visitas del sitio (página, fuente)", day: minDay(pageViews.map((r) => r.day)) });
  firstDays.push({ label: "visitas de la tienda y clics de botones", day: minDay(storeRows.map((r) => r.day)) });
  firstDays.push({ label: "vistas de artículos", day: minDay(articleViewRows.map((r) => r.day)) });
  firstDays.push({ label: "visitas por país", day: minDay(countryRows.map((r) => r.day)) });

  // ---------------------------------------------------------------------------------------------
  // Hoja: Productos
  // ---------------------------------------------------------------------------------------------
  const productById = new Map(products.map((p) => [p.id, p]));
  const paidAllBy = new Map(paidAll.map((r) => [r.productId, r._count._all]));
  const paid30By = new Map(paid30.map((r) => [r.productId, r._count._all]));
  const sampleBy = new Map<string, number>();
  samples.forEach((s) => sampleBy.set(s.productId, (sampleBy.get(s.productId) ?? 0) + 1));

  const productRows = products
    .map((p) => {
      const visits = getStats(store, `producto:${p.id}`);
      const clicks = getStats(store, `compra-en:/tienda/${p.slug}`);
      const type = p.isCollection ? "Colección" : p.parentId ? "Diseño" : p.kind === "book" ? "E-book" : "PDF descargable";
      const parent = p.parentId ? productById.get(p.parentId)?.title ?? "" : "";
      const purchases = paidAllBy.get(p.id) ?? 0;
      const row: Cell[] = [
        p.title,
        type,
        parent,
        p.published ? "Publicado" : "Borrador",
        p.priceUsd ?? null,
        p.sampleUrl ? "Sí" : "No",
        visits.today,
        visits.last7,
        visits.last30,
        visits.total,
        clicks.today,
        clicks.last30,
        clicks.total,
        sampleBy.get(p.id) ?? 0,
        paid30By.get(p.id) ?? 0,
        purchases,
        ratio(purchases, visits.total),
        `${origin}/tienda/${p.slug}`,
      ];
      return { row, order: visits.total };
    })
    .sort((a, b) => b.order - a.order)
    .map((x) => x.row);

  // ---------------------------------------------------------------------------------------------
  // Hoja: Artículos
  // ---------------------------------------------------------------------------------------------
  const articleRows = articles
    .map((a) => {
      const v = getStats(articleStats, a.id);
      const status = !a.published ? "Borrador" : a.publishedAt && a.publishedAt > now ? "Programado" : "Publicado";
      const row: Cell[] = [
        a.title,
        a.category,
        status,
        dayOf(a.publishedAt),
        a.isPremium ? "Sí" : "No",
        v.today,
        v.last7,
        v.last30,
        v.total,
        `${origin}/blog/${a.slug}`,
      ];
      return { row, order: v.total };
    })
    .sort((a, b) => b.order - a.order)
    .map((x) => x.row);

  // ---------------------------------------------------------------------------------------------
  // Hojas: Páginas, Fuentes y Visitas por día
  // ---------------------------------------------------------------------------------------------
  const pageNames = new Map<string, string>(Object.entries(STATIC_PAGE_NAMES));
  articles.forEach((a) => pageNames.set(`/blog/${a.slug}`, a.title));
  products.forEach((p) => pageNames.set(`/tienda/${p.slug}`, p.title));

  type PageAgg = { views: Stats; entries: Stats };
  const byPage = new Map<string, PageAgg>();
  const bySource = new Map<string, PageAgg>();
  let siteEntries = emptyStats();
  let siteViews = emptyStats();
  const agg = (map: Map<string, PageAgg>, key: string): PageAgg => {
    const found = map.get(key);
    if (found) return found;
    const created = { views: emptyStats(), entries: emptyStats() };
    map.set(key, created);
    return created;
  };
  const bump = (s: Stats, day: string, amount: number) => {
    s.total += amount;
    if (day >= cuts.from30) s.last30 += amount;
    if (day >= cuts.from7) s.last7 += amount;
    if (day === cuts.today) s.today += amount;
  };
  pageViews.forEach((r) => {
    const p = agg(byPage, r.path);
    bump(p.views, r.day, r.views);
    bump(p.entries, r.day, r.entries);
    const s = agg(bySource, r.source);
    bump(s.views, r.day, r.views);
    bump(s.entries, r.day, r.entries);
    bump(siteViews, r.day, r.views);
    bump(siteEntries, r.day, r.entries);
  });

  const pageSheetRows = Array.from(byPage.entries())
    .sort((a, b) => b[1].views.total - a[1].views.total)
    .map(([path, a]): Cell[] => [
      pageNames.get(path) ?? (path.startsWith("/signos/") ? `Signo: ${path.slice(8)}` : path),
      path === "otras" ? "" : `${origin}${path}`,
      a.views.today,
      a.views.last7,
      a.views.last30,
      a.views.total,
      a.entries.last30,
      a.entries.total,
    ]);

  const sourceSheetRows = Array.from(bySource.entries())
    .sort((a, b) => b[1].entries.total - a[1].entries.total)
    .map(([source, a]): Cell[] => [
      sourceLabel(source),
      a.views.last30,
      a.entries.last30,
      a.views.total,
      a.entries.total,
      ratio(a.entries.total, siteEntries.total),
    ]);

  const dailyRows = pageViews.slice(0, DAILY_ROWS_LIMIT).map((r): Cell[] => [
    r.day,
    pageNames.get(r.path) ?? r.path,
    r.path,
    sourceLabel(r.source),
    r.campaign,
    r.views,
    r.entries,
  ]);
  if (pageViews.length > DAILY_ROWS_LIMIT) warnings.push(`la hoja «Visitas por día» se cortó en ${DAILY_ROWS_LIMIT} filas (hay ${pageViews.length})`);

  // ---------------------------------------------------------------------------------------------
  // Hoja: Países
  // ---------------------------------------------------------------------------------------------
  const byCountry = new Map<string, PageAgg>();
  let countryEntriesTotal = 0;
  countryRows.forEach((r) => {
    const a = agg(byCountry, r.country);
    bump(a.views, r.day, r.views);
    bump(a.entries, r.day, r.entries);
    countryEntriesTotal += r.entries;
  });
  const countrySheetRows = Array.from(byCountry.entries())
    .sort((a, b) => b[1].entries.total - a[1].entries.total)
    .map(([code, a]): Cell[] => [
      countryName(code),
      code,
      a.views.last30,
      a.entries.last30,
      a.views.total,
      a.entries.total,
      ratio(a.entries.total, countryEntriesTotal),
    ]);

  // ---------------------------------------------------------------------------------------------
  // Hoja: Botones (compra, portada, artículos y lecturas)
  // ---------------------------------------------------------------------------------------------
  const buttonRows: Cell[][] = [];
  const pushButton = (group: string, label: string, s: Stats) => buttonRows.push([group, label, s.today, s.last7, s.last30, s.total]);

  (Object.keys(BUY_METHODS) as (keyof typeof BUY_METHODS)[]).forEach((method) => {
    pushButton("Clics de compra · por método de pago", BUY_METHODS[method], getStats(store, `compra:${method}`));
  });
  Array.from(store.keys())
    .filter((k) => k.startsWith("compra-fuente:"))
    .map((k) => ({ source: k.slice("compra-fuente:".length), stats: getStats(store, k) }))
    .sort((a, b) => b.stats.total - a.stats.total)
    .forEach((x) => pushButton("Clics de compra · por fuente de la visita", sourceLabel(x.source), x.stats));
  Array.from(store.keys())
    .filter((k) => k.startsWith("compra-en:"))
    .map((k) => ({ path: k.slice("compra-en:".length), stats: getStats(store, k) }))
    .sort((a, b) => b.stats.total - a.stats.total)
    .forEach((x) => pushButton("Clics de compra · por página", pageNames.get(x.path) ?? x.path, x.stats));
  (Object.keys(CTA_LABELS) as (keyof typeof CTA_LABELS)[]).forEach((cta) => {
    pushButton("Botones de portada y artículos", CTA_LABELS[cta], sumPrefix(store, `cta:${cta}:`));
  });
  const paidByService = new Map<string, number>();
  readingPaid.forEach((o) => paidByService.set(o.service, (paidByService.get(o.service) ?? 0) + 1));
  readingServices.forEach((service) => {
    (Object.keys(READING_CTA_KINDS) as (keyof typeof READING_CTA_KINDS)[]).forEach((kind) => {
      pushButton(`Lecturas · ${service.name}`, READING_CTA_KINDS[kind], sumPrefix(store, `cta:${readingCtaName(kind, service.slug)}:`));
    });
    buttonRows.push([`Lecturas · ${service.name}`, "Pedidos con el pago confirmado", null, null, null, paidByService.get(service.slug) ?? 0]);
  });

  // ---------------------------------------------------------------------------------------------
  // Hojas: Enlaces cortos, Suscriptores y Muestras
  // ---------------------------------------------------------------------------------------------
  const linkRows = shortLinks.map((l): Cell[] => [
    l.code,
    `${origin}/l/${l.code}`,
    l.path,
    l.source ? sourceLabel(l.source) : "",
    l.campaign,
    l.clicks,
    dayOf(l.createdAt),
    dayOf(l.lastClickAt),
  ]);

  type SubAgg = { active: number; recent: number; left: number; all: number };
  const bySub = new Map<string, SubAgg>();
  subscribers.forEach((s) => {
    const key = s.source && s.source.trim() ? s.source.trim() : "(sin origen registrado)";
    const a = bySub.get(key) ?? { active: 0, recent: 0, left: 0, all: 0 };
    a.all += 1;
    if (s.unsubscribedAt) a.left += 1;
    else {
      a.active += 1;
      if (s.createdAt >= since30) a.recent += 1;
    }
    bySub.set(key, a);
  });
  const subTotals: SubAgg = { active: 0, recent: 0, left: 0, all: 0 };
  const subRows = Array.from(bySub.entries())
    .sort((a, b) => b[1].active - a[1].active)
    .map(([source, a]): Cell[] => {
      subTotals.active += a.active;
      subTotals.recent += a.recent;
      subTotals.left += a.left;
      subTotals.all += a.all;
      return [source, a.active, a.recent, a.left, a.all];
    });
  subRows.push(["TOTAL", subTotals.active, subTotals.recent, subTotals.left, subTotals.all]);

  type SampleAgg = { title: string; people: number; requests: number; recent: number; sent: number; follow: number; skipBaja: number; skipCompro: number; skipVencido: number };
  const bySample = new Map<string, SampleAgg>();
  samples.forEach((s) => {
    const a =
      bySample.get(s.productId) ??
      { title: s.productTitle, people: 0, requests: 0, recent: 0, sent: 0, follow: 0, skipBaja: 0, skipCompro: 0, skipVencido: 0 };
    a.people += 1;
    a.requests += s.requestCount;
    if (s.createdAt >= since30) a.recent += 1;
    if (s.sampleSentAt) a.sent += 1;
    if (s.followUpSentAt) a.follow += 1;
    if (s.followUpSkipped === "baja") a.skipBaja += 1;
    if (s.followUpSkipped === "compro") a.skipCompro += 1;
    if (s.followUpSkipped === "vencido") a.skipVencido += 1;
    bySample.set(s.productId, a);
  });
  const sampleRows = Array.from(bySample.values())
    .sort((a, b) => b.people - a.people)
    .map((a): Cell[] => [a.title, a.people, a.requests, a.recent, a.sent, a.follow, a.skipBaja, a.skipCompro, a.skipVencido]);

  // ---------------------------------------------------------------------------------------------
  // Hoja: Resumen
  // ---------------------------------------------------------------------------------------------
  const productVisits = sumPrefix(store, "producto:");
  const buyClicks = sumPrefix(store, "compra:");
  const articleViewsTotal = Array.from(articleStats.values()).reduce(
    (sum, s) => ({ last30: sum.last30 + s.last30, total: sum.total + s.total }),
    { last30: 0, total: 0 }
  );
  const shortClicks = shortLinks.reduce((sum, l) => sum + l.clicks, 0);
  const paidTotal = paidAll.reduce((sum, r) => sum + r._count._all, 0);
  const paid30Total = paid30.reduce((sum, r) => sum + r._count._all, 0);
  const sampleRequests = samples.reduce((sum, s) => sum + s.requestCount, 0);
  const now0 = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short" }).format(now);

  summary.push(["Archivo generado (hora de Argentina)", now0, "Los días se cuentan en horario de Argentina, igual que en el panel."]);
  firstDays.forEach((f) =>
    summary.push([`Primer día con datos: ${f.label}`, f.day || "Sin datos", "Cada contador existe desde que se activó su rastreo: antes de esa fecha no hay números."])
  );
  summary.push(["Visitas al sitio (personas que entraron) · últimos 30 días", siteEntries.last30, "Entradas: veces que alguien empezó su visita en cualquier página."]);
  summary.push(["Visitas al sitio (personas que entraron) · total", siteEntries.total, ""]);
  summary.push(["Vistas de páginas · últimos 30 días", siteViews.last30, "Vistas: páginas que se abrieron (incluye artículos y fichas)."]);
  summary.push(["Vistas de páginas · total", siteViews.total, ""]);
  summary.push(["Vistas de artículos · últimos 30 días", articleViewsTotal.last30, ""]);
  summary.push(["Vistas de artículos · total", articleViewsTotal.total, ""]);
  summary.push(["Visitas a fichas de producto · últimos 30 días", productVisits.last30, "Es lo más cercano a «Ver producto»: el sitio no cuenta ese clic aparte."]);
  summary.push(["Visitas a fichas de producto · total", productVisits.total, ""]);
  summary.push(["Clics en botones de compra · últimos 30 días", buyClicks.last30, "Es un clic en el botón (Mercado Pago, PayPal o Amazon), no una compra."]);
  summary.push(["Clics en botones de compra · total", buyClicks.total, ""]);
  summary.push(["Compras pagadas · últimos 30 días", paid30Total, "Cuenta cada producto comprado (un carrito con 2 productos suma 2). Sin lecturas."]);
  summary.push(["Compras pagadas · total", paidTotal, ""]);
  summary.push(["Suscriptores activos al newsletter", subTotals.active, "Sin contar a quienes se dieron de baja."]);
  summary.push(["Altas al newsletter · últimos 30 días", subTotals.recent, ""]);
  summary.push(["Bajas del newsletter", subTotals.left, ""]);
  summary.push(["Personas que pidieron una muestra gratis", samples.length, `Solicitudes en total: ${sampleRequests}.`]);
  summary.push(["Clics en enlaces cortos (/l/…)", shortClicks, ""]);
  summary.push(["Productos publicados", products.filter((p) => p.published).length, ""]);
  summary.push(["Productos con muestra gratis cargada", products.filter((p) => p.published && p.sampleUrl).length, "Si es 0, ninguna ficha muestra el botón «Descargar muestra gratis»."]);
  summary.push(["Artículos publicados", articles.filter((a) => a.published && !(a.publishedAt && a.publishedAt > now)).length, ""]);
  summary.push(["Qué no se cuenta", "Tus visitas y clics", "Tampoco robots ni equipos marcados como «no contar». Si los números parecen bajos, es tráfico real."]);
  summary.push([
    "Bloques que no se pudieron leer",
    warnings.length ? warnings.join(" · ") : "Ninguno",
    warnings.length ? "Esas hojas pueden salir vacías o incompletas. Vuelve a descargar o revisa el registro de Vercel." : "",
  ]);

  return [
    { name: "Resumen", headers: ["Dato", "Valor", "Nota"], widths: [58, 26, 90], rows: summary },
    {
      name: "Productos",
      headers: [
        "Producto",
        "Tipo",
        "Colección (si es diseño)",
        "Estado",
        "Precio (USD)",
        "¿Tiene muestra gratis cargada?",
        "Visitas a la ficha hoy",
        "Visitas a la ficha 7 días",
        "Visitas a la ficha 30 días",
        "Visitas a la ficha total",
        "Clics de compra hoy",
        "Clics de compra 30 días",
        "Clics de compra total",
        "Personas que pidieron muestra",
        "Compras pagadas 30 días",
        "Compras pagadas total",
        "Compras ÷ visitas a la ficha",
        "Enlace",
      ],
      widths: [52, 16, 34, 12, 12, 16, 12, 12, 12, 12, 12, 12, 12, 14, 12, 12, 14, 60],
      rows: productRows,
      percentCols: [16],
    },
    {
      name: "Artículos",
      headers: ["Artículo", "Categoría", "Estado", "Fecha de publicación", "Solo miembros", "Vistas hoy", "Vistas 7 días", "Vistas 30 días", "Vistas total", "Enlace"],
      widths: [64, 18, 12, 16, 12, 11, 11, 11, 11, 70],
      rows: articleRows,
    },
    {
      name: "Páginas",
      headers: ["Página", "Dirección", "Vistas hoy", "Vistas 7 días", "Vistas 30 días", "Vistas total", "Entradas 30 días", "Entradas total"],
      widths: [60, 60, 11, 11, 11, 11, 13, 13],
      rows: pageSheetRows,
    },
    {
      name: "Fuentes",
      headers: ["Fuente de la visita", "Vistas 30 días", "Entradas 30 días", "Vistas total", "Entradas total", "% de las entradas (total)"],
      widths: [34, 14, 14, 14, 14, 18],
      rows: sourceSheetRows,
      percentCols: [5],
    },
    {
      name: "Visitas por día",
      headers: ["Día", "Página", "Dirección", "Fuente", "Campaña", "Vistas", "Entradas"],
      widths: [12, 56, 48, 26, 24, 10, 10],
      rows: dailyRows,
    },
    {
      name: "Países",
      headers: ["País", "Código", "Vistas 30 días", "Entradas 30 días", "Vistas total", "Entradas total", "% de las entradas (total)"],
      widths: [30, 9, 14, 14, 14, 14, 18],
      rows: countrySheetRows,
      percentCols: [6],
    },
    {
      name: "Botones",
      headers: ["Grupo", "Botón o detalle", "Hoy", "7 días", "30 días", "Total"],
      widths: [48, 60, 10, 10, 10, 10],
      rows: buttonRows,
    },
    {
      name: "Enlaces cortos",
      headers: ["Código", "Enlace corto", "Destino", "Fuente", "Campaña", "Clics", "Creado", "Último clic"],
      widths: [12, 44, 48, 20, 24, 9, 12, 12],
      rows: linkRows,
    },
    {
      name: "Suscriptores",
      headers: ["Origen de la suscripción", "Activos", "Altas últimos 30 días", "Bajas", "Total registrados"],
      widths: [40, 12, 20, 10, 18],
      rows: subRows,
    },
    {
      name: "Muestras gratis",
      headers: [
        "Producto",
        "Personas que pidieron",
        "Solicitudes en total",
        "Personas últimos 30 días",
        "Muestras enviadas",
        "Seguimientos enviados",
        "Seguimiento omitido: se dio de baja",
        "Seguimiento omitido: ya compró",
        "Seguimiento omitido: vencido",
      ],
      widths: [56, 14, 14, 14, 14, 14, 18, 18, 18],
      rows: sampleRows,
    },
  ];
}
