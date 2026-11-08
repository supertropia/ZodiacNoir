"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export type CommentView = {
  id: string;
  name: string;
  body: string;
  date: string;
  parentId: string | null;
  mine: boolean;
};

const inputClass =
  "focus-ring w-full rounded-xl border border-gold/40 bg-noir-bg px-4 py-3 font-body text-lg text-gold-pale placeholder:text-gold-dim/70 focus:border-gold";
const smallBtn =
  "focus-ring rounded-full border border-gold/50 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:bg-gold/10 disabled:opacity-50";

/** Comentarios de un artículo. Para comentar hay que iniciar sesión. */
export function ArticleComments({
  slug,
  comments,
  loggedIn,
  isAdmin,
  loginHref,
}: {
  slug: string;
  comments: CommentView[];
  loggedIn: boolean;
  isAdmin: boolean;
  loginHref: string;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (body: string, parentId: string | null) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleSlug: slug, body, parentId }),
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

  const remove = async (id: string) => {
    if (!confirm("¿Borrar este comentario?")) return;
    const res = await fetch(`/api/comments/${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
    else alert("No se pudo borrar el comentario.");
  };

  const roots = comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => comments.filter((c) => c.parentId === id);

  const renderComment = (c: CommentView, isReply: boolean) => (
    <li key={c.id} className={isReply ? "mt-4 border-l-2 border-gold/25 pl-4" : "rounded-2xl border border-gold/20 bg-noir-surface/40 p-5"}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-base text-gold-pale">{c.name}</p>
        <p className="font-ui text-xs text-gold-dim">{c.date}</p>
      </div>
      <p className="mt-2 whitespace-pre-line break-words font-body text-lg leading-relaxed text-gold-pale/90">{c.body}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {loggedIn && (
          <button type="button" className={smallBtn} onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>
            Responder
          </button>
        )}
        {(c.mine || isAdmin) && (
          <button type="button" className={smallBtn} onClick={() => remove(c.id)}>
            Borrar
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
          <label htmlFor={`reply-${c.id}`} className="sr-only">
            Tu respuesta
          </label>
          <textarea id={`reply-${c.id}`} rows={3} maxLength={1500} required className={inputClass} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Escribe tu respuesta…" />
          <button type="submit" disabled={busy} className={smallBtn}>
            {busy ? "Enviando…" : "Enviar respuesta"}
          </button>
        </form>
      )}
      {!isReply && repliesOf(c.id).length > 0 && <ul>{repliesOf(c.id).map((r) => renderComment(r, true))}</ul>}
    </li>
  );

  return (
    <section id="comentarios" aria-labelledby="comentarios-titulo" className="mt-14 scroll-mt-24 border-t border-gold/15 pt-10">
      <h2 id="comentarios-titulo" className="font-display text-2xl text-gold-pale">
        Comentarios{comments.length > 0 ? ` (${comments.length})` : ""}
      </h2>

      {loggedIn ? (
        <form
          className="mt-6 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            send(text, null);
          }}
        >
          <label htmlFor="nuevo-comentario" className="font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale">
            Deja tu comentario
          </label>
          <textarea id="nuevo-comentario" rows={4} maxLength={1500} required className={inputClass} value={text} onChange={(e) => setText(e.target.value)} placeholder="Comparte lo que te generó este artículo…" />
          <div className="flex items-center justify-between gap-3">
            <p className="font-ui text-xs text-gold-dim">{text.length}/1500 · Sé amable: los comentarios los lee toda la comunidad.</p>
            <button
              type="submit"
              disabled={busy}
              className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
            >
              {busy ? "Publicando…" : "Publicar comentario"}
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-6 rounded-2xl border-2 border-gold/50 bg-gold/10 px-6 py-6 text-center">
          <p className="font-display text-lg text-gold-pale">¡Debes iniciar sesión para dejar tus comentarios!</p>
          <p className="mt-1 font-body text-base text-gold-pale/80">Puedes entrar con tu cuenta de Google o con cualquier correo electrónico.</p>
          <Link
            href={loginHref}
            className="focus-ring mt-4 inline-block rounded-full bg-gold px-7 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
          >
            Iniciar sesión
          </Link>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-wine-bright/40 bg-wine/10 px-4 py-3 font-ui text-sm text-wine-bright">
          {error}
        </p>
      )}

      {roots.length === 0 ? (
        <p className="mt-8 font-body text-lg text-gold-pale/70">Todavía no hay comentarios. ¡Sé la primera persona en escribir!</p>
      ) : (
        <ul className="mt-8 space-y-5">{roots.map((c) => renderComment(c, false))}</ul>
      )}
    </section>
  );
}
