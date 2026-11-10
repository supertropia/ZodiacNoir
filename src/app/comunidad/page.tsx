import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { ComingSoon } from "@/components/ComingSoon";
import { getPageState } from "@/lib/page-visibility";
import { getViewer, displayName, formatCommunityDate } from "@/lib/community";
import { hasActiveMembership } from "@/lib/membership";
import { CommunityComposer } from "@/components/community/CommunityComposer";
import { CommunityPostCard, type CommunityPostView } from "@/components/community/CommunityPostCard";

export const metadata: Metadata = {
  title: "Comunidad Zodiac Noir",
  description: "Un espacio exclusivo para miembros: comparte tus procesos, tus creaciones y tus ejercicios de arteterapia.",
  alternates: { canonical: "/comunidad" },
  // Es un espacio privado para miembros: no tiene que aparecer en Google.
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const PAGE_SIZE = 12;

export default async function ComunidadPage({ searchParams }: { searchParams?: { tema?: string; pagina?: string } }) {
  // Comunidad oculta o programada (todavía no llegó la hora): el público ve "Próximamente".
  // La administración ve la página completa para revisarla.
  const session = await getServerSession(authOptions);
  const pageState = await getPageState("comunidad");
  if (!pageState.live && !isAdminEmail(session?.user?.email)) {
    return <ComingSoon pageKey="comunidad" publishAt={pageState.mode === "scheduled" ? pageState.publishAt : null} />;
  }

  const viewer = await getViewer();

  if (!viewer) {
    return (
      <Gate
        eyebrow="Comunidad Zodiac Noir"
        title="Un espacio para compartir tu proceso"
        text="La Comunidad es exclusiva para miembros. Inicia sesión con tu cuenta para entrar."
        href={`/ingresar?volver=${encodeURIComponent("/comunidad")}`}
        label="Iniciar sesión"
      />
    );
  }

  const isMember = viewer.isAdmin || (await hasActiveMembership(viewer.email));
  if (!isMember) {
    return (
      <Gate
        eyebrow="Comunidad Zodiac Noir · Exclusiva para miembros"
        title="Sé parte de algo más grande"
        text="Comparte tus procesos y creaciones de arteterapia, participa en el tema del mes y conversa con otras personas que transitan su camino. Se incluye con la membresía."
        href="/membresia"
        label="Conocer la membresía"
      />
    );
  }

  const topics = await prisma.communityTopic.findMany({ orderBy: [{ featured: "desc" }, { createdAt: "desc" }], take: 30 });
  const featured = topics.find((t) => t.featured) ?? null;
  const activeTopicId = topics.some((t) => t.id === searchParams?.tema) ? (searchParams?.tema as string) : null;
  const page = Math.max(1, Number(searchParams?.pagina) || 1);

  const where = { hidden: false, ...(activeTopicId ? { topicId: activeTopicId } : {}) };
  const [total, posts] = await Promise.all([
    prisma.communityPost.count({ where }),
    prisma.communityPost.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { user: { select: { name: true } }, topic: { select: { title: true } }, _count: { select: { hearts: true } } },
    }),
  ]);

  const postIds = posts.map((p) => p.id);
  const comments = postIds.length
    ? await prisma.communityComment.findMany({
        where: { postId: { in: postIds }, hidden: false },
        orderBy: { createdAt: "asc" },
        include: { user: { select: { name: true } }, _count: { select: { hearts: true } } },
      })
    : [];
  const [myPostHearts, myCommentHearts] = await Promise.all([
    postIds.length ? prisma.communityHeart.findMany({ where: { userId: viewer.id, postId: { in: postIds } }, select: { postId: true } }) : [],
    comments.length ? prisma.communityHeart.findMany({ where: { userId: viewer.id, commentId: { in: comments.map((c) => c.id) } }, select: { commentId: true } }) : [],
  ]);
  const likedPosts = new Set(myPostHearts.map((h) => h.postId));
  const likedComments = new Set(myCommentHearts.map((h) => h.commentId));

  const views: CommunityPostView[] = posts.map((p) => ({
    id: p.id,
    title: p.title,
    body: p.body,
    imageUrl: p.imageUrl,
    name: displayName(p.user.name, "Miembro de Zodiac Noir"),
    date: formatCommunityDate(p.createdAt),
    topic: p.topic?.title ?? null,
    hearts: p._count.hearts,
    liked: likedPosts.has(p.id),
    mine: p.userId === viewer.id,
    comments: comments
      .filter((c) => c.postId === p.id)
      .map((c) => ({
        id: c.id,
        name: displayName(c.user.name, "Miembro de Zodiac Noir"),
        body: c.body,
        date: formatCommunityDate(c.createdAt),
        parentId: c.parentId,
        hearts: c._count.hearts,
        liked: likedComments.has(c.id),
        mine: c.userId === viewer.id,
      })),
  }));

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (n: number) => `/comunidad?${new URLSearchParams({ ...(activeTopicId ? { tema: activeTopicId } : {}), pagina: String(n) }).toString()}`;

  return (
    <div className="mx-auto max-w-3xl px-5 py-14">
      <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Exclusivo para miembros</p>
      <h1 className="mt-2 font-display text-4xl text-gold-pale">Comunidad Zodiac Noir</h1>
      <p className="mt-3 font-body text-xl leading-relaxed text-gold-pale/85">
        Un espacio para compartir tus procesos, tus creaciones y tus ejercicios de arteterapia. Lee con respeto, comenta con cariño y reacciona con un corazón.
      </p>

      {featured && (
        <section aria-labelledby="tema-mes" className="mt-8 rounded-3xl border-2 border-gold bg-gold/10 p-6 sm:p-8">
          <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">★ Tema del mes</p>
          <h2 id="tema-mes" className="mt-1 font-display text-2xl text-gold-pale">
            {featured.title}
          </h2>
          {featured.description && <p className="mt-3 whitespace-pre-line font-body text-lg leading-relaxed text-gold-pale/90">{featured.description}</p>}
        </section>
      )}

      <div className="mt-8">
        <CommunityComposer topics={topics.map((t) => ({ id: t.id, title: t.title, featured: t.featured }))} />
      </div>

      {topics.length > 0 && (
        <nav aria-label="Filtrar por tema" className="mt-10 flex flex-wrap gap-2">
          <Link href="/comunidad" className={`rounded-full border px-4 py-1.5 font-ui text-xs uppercase tracking-wide ${!activeTopicId ? "border-gold bg-gold/15 text-gold-pale" : "border-gold/30 text-gold-pale/80 hover:bg-gold/10"}`}>
            Todo
          </Link>
          {topics.map((t) => (
            <Link key={t.id} href={`/comunidad?tema=${t.id}`} className={`rounded-full border px-4 py-1.5 font-ui text-xs uppercase tracking-wide ${activeTopicId === t.id ? "border-gold bg-gold/15 text-gold-pale" : "border-gold/30 text-gold-pale/80 hover:bg-gold/10"}`}>
              {t.title}
            </Link>
          ))}
        </nav>
      )}

      <div className="mt-8 space-y-6">
        {views.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-gold/30 px-6 py-10 text-center font-body text-lg text-gold-pale/75">
            Todavía no hay publicaciones. ¡Sé la primera persona en compartir su experiencia!
          </p>
        ) : (
          views.map((post) => <CommunityPostCard key={post.id} post={post} isAdmin={viewer.isAdmin} />)
        )}
      </div>

      {totalPages > 1 && (
        <nav aria-label="Páginas" className="mt-10 flex items-center justify-between font-ui text-sm text-gold-pale">
          {page > 1 ? <Link href={pageHref(page - 1)} className="text-gold hover:text-gold-bright">← Más recientes</Link> : <span />}
          <span className="text-gold-dim">Página {page} de {totalPages}</span>
          {page < totalPages ? <Link href={pageHref(page + 1)} className="text-gold hover:text-gold-bright">Más antiguas →</Link> : <span />}
        </nav>
      )}

      <p className="mt-12 text-center font-ui text-xs leading-relaxed text-gold-dim">
        Esta comunidad es un espacio de expresión y autoconocimiento. Lo que se comparte aquí no reemplaza la atención médica ni psicológica. Si algo
        incumple el respeto entre personas, la administración puede ocultarlo.
      </p>
    </div>
  );
}

function Gate({ eyebrow, title, text, href, label }: { eyebrow: string; title: string; text: string; href: string; label: string }) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-20 text-center">
      <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">{eyebrow}</p>
      <h1 className="mt-3 font-display text-4xl text-gold-pale">{title}</h1>
      <p className="mx-auto mt-5 max-w-xl font-body text-xl leading-relaxed text-gold-pale/85">{text}</p>
      <Link href={href} className="focus-ring mt-8 inline-block rounded-full bg-gold px-8 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright">
        {label}
      </Link>
    </div>
  );
}
