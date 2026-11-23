import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { DeleteArticleButton } from "@/components/admin/DeleteArticleButton";
import { formatPublicationDateTime, getPublicationStatus } from "@/lib/publication";
import type { ArticleViewStats } from "@/lib/views";
import { getBlogViewsReport, getBlogTraffic, countVisibleArticleComments } from "@/lib/blog-stats";
import { isNoTrackDevice } from "@/lib/no-track";
import { TrackedLinkMenu } from "@/components/admin/TrackedLinkMenu";
import { ShareLinkCard } from "@/components/admin/ShareLinkCard";
import { BlogStatsPanel, type BlogStatsRow } from "@/components/admin/BlogStatsPanel";
import { AdminBlocks, type AdminBlock } from "@/components/admin/AdminBlocks";

export const dynamic = "force-dynamic";

type ArticleRowData = {
  id: string;
  title: string;
  slug: string;
  category: string;
  published: boolean;
  publishedAt: Date | null;
};

const STATUS_STYLES = {
  draft: { label: "Borrador", className: "bg-gold/15 text-gold-dim" },
  scheduled: { label: "Programado", className: "bg-gold/25 text-gold-bright" },
  published: { label: "Publicado", className: "bg-green-800/40 text-green-300" },
} as const;

const NUMBER_FORMAT = new Intl.NumberFormat("es-AR");

// Mes y año de cada artículo según la hora de Argentina (para armar los bloques por mes).
const AR_ZONE = "America/Argentina/Buenos_Aires";
const MONTH_PARTS = new Intl.DateTimeFormat("es-AR", { timeZone: AR_ZONE, month: "long", year: "numeric" });
const MONTH_KEY = new Intl.DateTimeFormat("en-CA", { timeZone: AR_ZONE, year: "numeric", month: "2-digit" });

function monthTitle(date: Date): string {
  const parts = MONTH_PARTS.formatToParts(date);
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${year}`.trim();
}

function ArticleRow({
  article,
  now,
  stats,
}: {
  article: ArticleRowData;
  now: Date;
  stats?: ArticleViewStats;
}) {
  const status = getPublicationStatus(article, now);
  const style = STATUS_STYLES[status];

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gold/15 bg-noir-surface/40 p-5">
      <div>
        <div className="mb-1 flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 font-ui text-xs uppercase tracking-wide ${style.className}`}>
            {style.label}
          </span>
          <span className="font-ui text-xs uppercase tracking-wide text-gold-dim">{article.category}</span>
        </div>
        <h3 className="font-display text-lg text-gold-pale">{article.title}</h3>
        <p className="font-ui text-xs text-gold-dim">/blog/{article.slug}</p>
        {status !== "draft" && article.publishedAt && (
          <p className="mt-1 font-ui text-xs text-gold-dim">
            {status === "scheduled" ? "Se publica: " : "Publicado: "}
            {formatPublicationDateTime(article.publishedAt)}
          </p>
        )}
        {status === "published" && (
          <p className="mt-1 font-ui text-xs text-gold-pale/80">
            <span className="text-gold">{NUMBER_FORMAT.format(stats?.total ?? 0)}</span>{" "}
            {(stats?.total ?? 0) === 1 ? "vista" : "vistas"} en total ·{" "}
            <span className="text-gold">{NUMBER_FORMAT.format(stats?.last7 ?? 0)}</span> en los últimos 7 días ·{" "}
            <span className="text-gold">{NUMBER_FORMAT.format(stats?.last30 ?? 0)}</span> en los últimos 30
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {status === "published" && <TrackedLinkMenu path={`/blog/${article.slug}`} />}
        <Link
          href={`/admin/articulos/${article.id}`}
          className="focus-ring rounded-full border border-gold/40 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10"
        >
          Editar
        </Link>
        <DeleteArticleButton id={article.id} title={article.title} />
      </div>
    </div>
  );
}

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams?: { guardado?: string };
}) {
  const now = new Date();
  const articles = await prisma.article.findMany({
    orderBy: { updatedAt: "desc" },
  });
  const [blogReport, commentsTotal, blogTraffic] = await Promise.all([
    getBlogViewsReport(now),
    countVisibleArticleComments(),
    getBlogTraffic(now),
  ]);
  const viewStats = blogReport.stats;

  // Todos los artículos publicados con sus vistas (el panel «Estadísticas del blog» los ordena).
  const statsRows: BlogStatsRow[] = articles
    .filter((a) => getPublicationStatus(a, now) === "published")
    .map((a) => ({
      id: a.id,
      title: a.title,
      slug: a.slug,
      total: viewStats.get(a.id)?.total ?? 0,
      last7: viewStats.get(a.id)?.last7 ?? 0,
      last30: viewStats.get(a.id)?.last30 ?? 0,
    }));

  // Programados: los que todavía no llegaron a su fecha, del más próximo al más lejano.
  const scheduled = articles
    .filter((a) => getPublicationStatus(a, now) === "scheduled")
    .sort((a, b) => (a.publishedAt?.getTime() ?? 0) - (b.publishedAt?.getTime() ?? 0));
  // Resto: primero los borradores (sin fecha de publicación, del editado más reciente al más viejo) y
  // después los publicados, del más reciente al más antiguo según su fecha de publicación.
  const rest = articles
    .filter((a) => getPublicationStatus(a, now) !== "scheduled")
    .sort((a, b) => {
      const aDraft = getPublicationStatus(a, now) === "draft";
      const bDraft = getPublicationStatus(b, now) === "draft";
      if (aDraft !== bDraft) return aDraft ? -1 : 1;
      if (aDraft) return b.updatedAt.getTime() - a.updatedAt.getTime();
      return (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0);
    });

  // Bloques: primero los borradores y después un bloque por mes y año (del más reciente al más antiguo).
  // Dentro de cada mes, los artículos van del más reciente al más viejo (ya vienen ordenados así).
  const blocks: AdminBlock[] = [];
  const drafts = rest.filter((a) => getPublicationStatus(a, now) === "draft");
  if (drafts.length > 0) {
    blocks.push({
      key: "borradores",
      title: "Borradores",
      subtitle: "sin publicar",
      count: drafts.length,
      children: drafts.map((a) => <ArticleRow key={a.id} article={a} now={now} stats={viewStats.get(a.id)} />),
    });
  }
  const months = new Map<string, { title: string; items: typeof rest }>();
  for (const a of rest) {
    if (getPublicationStatus(a, now) === "draft") continue;
    const key = a.publishedAt ? MONTH_KEY.format(a.publishedAt) : "sin-fecha";
    const title = a.publishedAt ? monthTitle(a.publishedAt) : "Sin fecha";
    const group = months.get(key) ?? { title, items: [] };
    group.items.push(a);
    months.set(key, group);
  }
  Array.from(months.entries()).forEach(([key, group]) => {
    blocks.push({
      key,
      title: group.title,
      count: group.items.length,
      children: group.items.map((a) => <ArticleRow key={a.id} article={a} now={now} stats={viewStats.get(a.id)} />),
    });
  });

  // Confirmación del último guardado: se arma con lo que realmente hay en la base de datos.
  const savedId = typeof searchParams?.guardado === "string" ? searchParams.guardado : "";
  const savedArticle = savedId ? articles.find((a) => a.id === savedId) : undefined;
  const savedStatus = savedArticle ? getPublicationStatus(savedArticle, now) : null;

  return (
    <div>
      {savedId && savedArticle && savedStatus && (
        <div
          role="status"
          className="mb-8 rounded-xl border border-green-800/50 bg-green-900/20 px-5 py-4 font-ui text-sm text-green-300"
        >
          <strong className="font-medium">Guardado. </strong>
          {savedStatus === "draft" && <>«{savedArticle.title}» quedó como borrador.</>}
          {savedStatus === "scheduled" && savedArticle.publishedAt && (
            <>
              «{savedArticle.title}» quedó programado para el {formatPublicationDateTime(savedArticle.publishedAt)} (hora de
              Argentina). Lo encuentras en el desplegable «Próximas publicaciones».
            </>
          )}
          {savedStatus === "published" && <>«{savedArticle.title}» está publicado.</>}
        </div>
      )}
      {savedId && !savedArticle && (
        <div
          role="alert"
          className="mb-8 rounded-xl border border-wine/50 bg-wine/10 px-5 py-4 font-ui text-sm text-wine-bright"
        >
          <strong className="font-medium">Atención: </strong>
          el servidor confirmó el guardado, pero ese artículo no aparece en la base de datos. Anota la hora exacta y revisa
          los registros (logs) de Vercel antes de seguir.
        </div>
      )}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Link href="/admin/estadisticas" className="rounded-xl border border-gold/15 bg-noir-surface/40 p-5 transition hover:border-gold/40">
          <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Visitas</p>
          <h2 className="mt-1 font-display text-xl text-gold-pale">Estadísticas →</h2>
        </Link>
        <Link href="/admin/planes" className="rounded-xl border border-gold/15 bg-noir-surface/40 p-5 transition hover:border-gold/40">
          <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Monetización</p>
          <h2 className="mt-1 font-display text-xl text-gold-pale">Planes de membresía →</h2>
        </Link>
        <Link href="/admin/productos" className="rounded-xl border border-gold/15 bg-noir-surface/40 p-5 transition hover:border-gold/40">
          <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Monetización</p>
          <h2 className="mt-1 font-display text-xl text-gold-pale">Productos (PDFs) →</h2>
        </Link>
      </div>

      <ShareLinkCard
        title="Comparte el enlace del blog"
        path="/blog"
        label="Copiar enlace del blog"
        description="Toca el botón, elige la red donde lo vas a pegar (YouTube, Instagram, Facebook, TikTok, WhatsApp…) y el enlace se copia solo. Lleva al listado de todos los artículos. Para un artículo puntual, usa el botón «Copiar link» de cada uno, más abajo."
      />

      <BlogStatsPanel
        rows={statsRows}
        daily={blogReport.daily}
        todayViews={blogReport.today}
        commentsTotal={commentsTotal}
        noTrackOn={isNoTrackDevice()}
        traffic={blogTraffic}
      />

      <div className="mb-8 flex items-center justify-between">
        <h1 className="font-display text-3xl text-gold-pale">Artículos</h1>
        <Link
          href="/admin/articulos/nuevo"
          className="focus-ring rounded-full bg-gold px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
        >
          + Nuevo artículo
        </Link>
      </div>

      {articles.length === 0 && (
        <p className="font-body text-lg text-gold-dim">Todavía no creaste ningún artículo.</p>
      )}

      {/* Desplegable con todo lo programado. Siempre se muestra (aunque esté vacío) para que se sepa dónde mirar. */}
      <details open className="group mb-10 rounded-xl border border-gold/20 bg-noir-surface/30">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 [&::-webkit-details-marker]:hidden">
          <span className="flex flex-wrap items-center gap-3">
            <span aria-hidden="true" className="text-gold transition-transform group-open:rotate-90">
              ▸
            </span>
            <span className="font-display text-xl text-gold-pale">Próximas publicaciones</span>
            <span className="rounded-full bg-gold/25 px-2.5 py-0.5 font-ui text-xs uppercase tracking-wide text-gold-bright">
              {scheduled.length} {scheduled.length === 1 ? "programado" : "programados"}
            </span>
          </span>
          {scheduled[0]?.publishedAt && (
            <span className="hidden font-ui text-xs text-gold-dim sm:block">
              Próximo: {formatPublicationDateTime(scheduled[0].publishedAt)}
            </span>
          )}
        </summary>
        <div className="space-y-3 border-t border-gold/15 p-5">
          {scheduled.length === 0 ? (
            <p className="font-ui text-sm text-gold-dim">
              No hay artículos programados. Al elegir una fecha futura y pulsar «Programar publicación», aparecerán acá.
            </p>
          ) : (
            <>
              <p className="font-ui text-xs text-gold-dim">
                Ordenados por fecha. Se publican solos a la hora indicada (hora de Argentina).
              </p>
              {scheduled.map((a) => (
                <ArticleRow key={a.id} article={a} now={now} stats={viewStats.get(a.id)} />
              ))}
            </>
          )}
        </div>
      </details>

      {rest.length > 0 && (
        <>
          <h2 className="mb-4 font-display text-xl text-gold-pale">Todos los artículos, por mes</h2>
          <AdminBlocks blocks={blocks} storageKey="zn-admin-articulos" noun="artículo" nounPlural="artículos" />
        </>
      )}
    </div>
  );
}
