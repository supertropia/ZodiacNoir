"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HeartButton } from "@/components/community/HeartButton";

export type CommunityCommentView = {
  id: string;
  name: string;
  body: string;
  date: string;
  parentId: string | null;
  hearts: number;
  liked: boolean;
  mine: boolean;
};

export type CommunityPostView = {
  id: string;
  title: string;
  body: string;
  imageUrl: string | null;
  name: string;
  date: string;
  topic: string | null;
  hearts: number;
  liked: boolean;
  mine: boolean;
  comments: CommunityCommentView[];
};

const inputClass =
  "focus-ring w-full rounded-xl border border-gold/40 bg-noir-bg px-4 py-3 font-body text-lg text-gold-pale placeholder:text-gold-dim/70 focus:border-gold";
const smallBtn =
  "focus-ring rounded-full border border-gold/50 px-3.5 py-1.5 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:bg-gold/10 disabled:opacity-50";

/** Una publicación de la Comunidad, con corazones, comentarios y respuestas. */
export function CommunityPostCard({ post, isAdmin }: { post: CommunityPostView; isAdmin: boolean }) {
  const router = useRouter();
  const [showComments, setShowComments] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (body: string, parentId: string | null) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/community/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId: post.id, body, parentId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo publicar tu comentario.");
      if (parentId) {
        setReplyText("");
        setReplyTo(null);
      } else {
        setText("");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo publicar tu comentario.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (kind: "posts" | "comments", id: string, question: string) => {
    if (!confirm(question)) return;
    const res = await fetch(`/api/community/${kind}/${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
    else alert("No se pudo borrar.");
  };

  const moderate = async (type: "post" | "comment", id: string) => {
    if (!confirm("¿Ocultar esto de la Comunidad? Podrás volver a mostrarlo desde Admin › Comunidad.")) return;
    const res = await fetch("/api/admin/community/moderate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, id, action: "hide" }),
    });
    if (res.ok) router.refresh();
    else alert("No se pudo ocultar.");
  };

  const roots = post.comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => post.comments.filter((c) => c.parentId === id);

  const renderComment = (c: CommunityCommentView, isReply: boolean) => (
    <li key={c.id} className={isReply ? "mt-3 border-l-2 border-gold/25 pl-4" : "rounded-xl border border-gold/15 bg-noir-bg/40 p-4"}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-base text-gold-pale">{c.name}</p>
        <p className="font-ui text-xs text-gold-dim">{c.date}</p>
      </div>
      <p className="mt-1.5 whitespace-pre-line break-words font-body text-lg leading-relaxed text-gold-pale/90">{c.body}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <HeartButton commentId={c.id} initialCount={c.hearts} initialLiked={c.liked} label="este comentario" />
        <button type="button" className={smallBtn} onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>
          Responder
        </button>
        {c.mine && (
          <button type="button" className={smallBtn} onClick={() => remove("comments", c.id, "¿Borrar tu comentario?")}>
            Borrar
          </button>
        )}
        {isAdmin && (
          <button type="button" className={smallBtn} onClick={() => moderate("comment", c.id)}>
            Ocultar
          </button>
        )}
      </div>
      {replyTo === c.id && (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(replyText, c.id);
          }}
        >
          <label htmlFor={`rp-${c.id}`} className="sr-only">
            Tu respuesta
          </label>
          <textarea id={`rp-${c.id}`} rows={3} required maxLength={1500} className={inputClass} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Escribe tu respuesta…" />
          <button type="submit" disabled={busy} className={smallBtn}>
            {busy ? "Enviando…" : "Enviar respuesta"}
          </button>
        </form>
      )}
      {!isReply && repliesOf(c.id).length > 0 && <ul>{repliesOf(c.id).map((r) => renderComment(r, true))}</ul>}
    </li>
  );

  return (
    <article className="rounded-3xl border border-gold/25 bg-noir-surface/50 p-5 sm:p-7">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-base text-gold-pale">{post.name}</p>
        <p className="font-ui text-xs text-gold-dim">{post.date}</p>
      </header>
      {post.topic && (
        <p className="mt-2 inline-block rounded-full border border-gold/40 bg-gold/10 px-3 py-1 font-ui text-[11px] uppercase tracking-wide text-gold">
          {post.topic}
        </p>
      )}
      <h3 className="mt-3 font-display text-2xl leading-snug text-gold-pale">{post.title}</h3>
      <p className="mt-3 whitespace-pre-line break-words font-body text-lg leading-relaxed text-gold-pale/90">{post.body}</p>
      {post.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.imageUrl} alt={`Imagen de la publicación «${post.title}»`} loading="lazy" className="mt-4 max-h-[34rem] w-full rounded-2xl border border-gold/20 object-contain" />
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <HeartButton postId={post.id} initialCount={post.hearts} initialLiked={post.liked} label="esta publicación" />
        <button type="button" className={smallBtn} aria-expanded={showComments} onClick={() => setShowComments((v) => !v)}>
          💬 Comentarios ({post.comments.length})
        </button>
        {post.mine && (
          <button type="button" className={smallBtn} onClick={() => remove("posts", post.id, "¿Borrar tu publicación? Esta acción no se puede deshacer.")}>
            Borrar
          </button>
        )}
        {isAdmin && (
          <button type="button" className={smallBtn} onClick={() => moderate("post", post.id)}>
            Ocultar
          </button>
        )}
      </div>

      {showComments && (
        <div className="mt-5 space-y-4 border-t border-gold/15 pt-5">
          {roots.length > 0 && <ul className="space-y-3">{roots.map((c) => renderComment(c, false))}</ul>}
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              send(text, null);
            }}
          >
            <label htmlFor={`c-${post.id}`} className="font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale">
              Escribe un comentario
            </label>
            <textarea id={`c-${post.id}`} rows={3} required maxLength={1500} className={inputClass} value={text} onChange={(e) => setText(e.target.value)} placeholder="Comparte lo que te despierta esta publicación…" />
            <button type="submit" disabled={busy} className={smallBtn}>
              {busy ? "Enviando…" : "Comentar"}
            </button>
          </form>
          {error && (
            <p role="alert" className="rounded-xl border border-wine-bright/40 bg-wine/10 px-4 py-3 font-ui text-sm text-wine-bright">
              {error}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
