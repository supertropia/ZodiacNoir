import Link from "next/link";

/**
 * Aviso al comienzo de cada artículo: invita a dejar un comentario y a compartirlo.
 * Si el artículo es solo para miembros no hay comentarios a la vista, así que solo invita a compartir.
 */
export function ArticleInvite({ canComment }: { canComment: boolean }) {
  return (
    <section
      aria-labelledby="article-invite-title"
      className="mt-6 flex flex-col gap-4 rounded-2xl border border-gold/30 bg-gold/10 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
    >
      <div>
        <h2 id="article-invite-title" className="font-display text-xl text-gold-pale">
          {canComment ? "¿Disfrutaste el artículo?" : "¿Te está gustando?"}
        </h2>
        <p className="mt-1 font-body text-lg leading-snug text-gold-pale/85">
          {canComment
            ? "Cuéntame qué te pareció: deja tu comentario al final y compártelo con alguien más."
            : "Compártelo con alguien más, seguro le encantará."}
        </p>
      </div>
      {canComment && (
        <Link
          href="#comentarios"
          className="focus-ring inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-gold px-6 py-3 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
        >
          Dejar un comentario
        </Link>
      )}
    </section>
  );
}
