import { prisma } from "@/lib/prisma";
import { formatCommunityDate, displayName } from "@/lib/community";
import { ModerateButtons, NewTopicForm, TopicActions } from "@/components/admin/CommunityAdminTools";
import { ShareLinkCard } from "@/components/admin/ShareLinkCard";
import { getPageState } from "@/lib/page-visibility";

export const metadata = { title: "Comunidad · Panel" };
export const dynamic = "force-dynamic";

function Snippet({ text }: { text: string }) {
  return <p className="mt-1 whitespace-pre-line break-words font-body text-base text-gold-pale/85">{text.length > 300 ? `${text.slice(0, 300)}…` : text}</p>;
}

export default async function AdminCommunityPage() {
  const communityState = await getPageState("comunidad");
  const [topics, posts, comments, articleComments] = await Promise.all([
    prisma.communityTopic.findMany({ orderBy: [{ featured: "desc" }, { createdAt: "desc" }], include: { _count: { select: { posts: true } } } }),
    prisma.communityPost.findMany({ orderBy: { createdAt: "desc" }, take: 30, include: { user: { select: { name: true, email: true } } } }),
    prisma.communityComment.findMany({ orderBy: { createdAt: "desc" }, take: 30, include: { user: { select: { name: true, email: true } } } }),
    prisma.articleComment.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { user: { select: { name: true, email: true } }, article: { select: { title: true, slug: true } } },
    }),
  ]);

  return (
    <div className="space-y-12">
      <header>
        <h1 className="font-display text-3xl text-gold-pale">Comunidad y comentarios</h1>
        <p className="mt-2 max-w-2xl font-body text-lg text-gold-pale/80">
          Acá creas los temas del mes de la Comunidad y moderas lo que escribe la gente. Lo que ocultas deja de verse en el sitio, pero puedes volver a mostrarlo.
        </p>
      </header>

      <ShareLinkCard
        title="Comparte el enlace de la Comunidad"
        path="/comunidad"
        label="Copiar enlace de la Comunidad"
        hiddenNote={
          communityState.live
            ? undefined
            : "Hoy la Comunidad está oculta: quien abra el enlace verá «Próximamente». Cuando la abras, el mismo enlace llevará a la página completa."
        }
      />

      <section className="space-y-5">
        <h2 className="font-display text-2xl text-gold-pale">Temas</h2>
        <NewTopicForm />
        <ul className="space-y-3">
          {topics.map((t) => (
            <li key={t.id} className="rounded-2xl border border-gold/25 bg-noir-surface/50 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg text-gold-pale">
                    {t.featured && <span className="mr-2 text-gold">★ Tema del mes</span>}
                    {t.title}
                  </h3>
                  <p className="font-ui text-xs text-gold-dim">{t._count.posts} publicaciones</p>
                </div>
                <TopicActions id={t.id} title={t.title} featured={t.featured} />
              </div>
            </li>
          ))}
          {topics.length === 0 && <li className="font-body text-lg text-gold-pale/70">Todavía no creaste ningún tema.</li>}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl text-gold-pale">Últimas publicaciones de la Comunidad</h2>
        {posts.map((p) => (
          <article key={p.id} className={`rounded-2xl border p-5 ${p.hidden ? "border-wine/50 bg-wine/10" : "border-gold/25 bg-noir-surface/50"}`}>
            <p className="font-ui text-xs text-gold-dim">
              {displayName(p.user.name, "Sin nombre")} · {p.user.email} · {formatCommunityDate(p.createdAt)} {p.hidden ? "· OCULTA" : ""}
            </p>
            <h3 className="mt-1 font-display text-lg text-gold-pale">{p.title}</h3>
            <Snippet text={p.body} />
            {p.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.imageUrl} alt="" className="mt-3 h-24 w-auto rounded-lg border border-gold/25 object-cover" />
            )}
            <div className="mt-3">
              <ModerateButtons type="post" id={p.id} hidden={p.hidden} />
            </div>
          </article>
        ))}
        {posts.length === 0 && <p className="font-body text-lg text-gold-pale/70">Todavía no hay publicaciones.</p>}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl text-gold-pale">Últimos comentarios de la Comunidad</h2>
        {comments.map((c) => (
          <article key={c.id} className={`rounded-2xl border p-5 ${c.hidden ? "border-wine/50 bg-wine/10" : "border-gold/25 bg-noir-surface/50"}`}>
            <p className="font-ui text-xs text-gold-dim">
              {displayName(c.user.name, "Sin nombre")} · {c.user.email} · {formatCommunityDate(c.createdAt)} {c.hidden ? "· OCULTO" : ""}
            </p>
            <Snippet text={c.body} />
            <div className="mt-3">
              <ModerateButtons type="comment" id={c.id} hidden={c.hidden} />
            </div>
          </article>
        ))}
        {comments.length === 0 && <p className="font-body text-lg text-gold-pale/70">Todavía no hay comentarios.</p>}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl text-gold-pale">Últimos comentarios del blog</h2>
        {articleComments.map((c) => (
          <article key={c.id} className={`rounded-2xl border p-5 ${c.hidden ? "border-wine/50 bg-wine/10" : "border-gold/25 bg-noir-surface/50"}`}>
            <p className="font-ui text-xs text-gold-dim">
              {displayName(c.user.name, "Sin nombre")} · {c.user.email} · en «{c.article.title}» · {formatCommunityDate(c.createdAt)} {c.hidden ? "· OCULTO" : ""}
            </p>
            <Snippet text={c.body} />
            <div className="mt-3">
              <ModerateButtons type="article-comment" id={c.id} hidden={c.hidden} />
            </div>
          </article>
        ))}
        {articleComments.length === 0 && <p className="font-body text-lg text-gold-pale/70">Todavía no hay comentarios en el blog.</p>}
      </section>
    </div>
  );
}
