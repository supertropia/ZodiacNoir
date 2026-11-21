import { TrackedLinkMenu } from "@/components/admin/TrackedLinkMenu";

/**
 * Tarjeta «Comparte el enlace» para el panel: el mismo diseño que la del newsletter.
 * Toca el botón, elige la red (YouTube, Instagram, Facebook, TikTok, WhatsApp…) y el enlace se copia solo.
 * Si la página está oculta, el enlace igual se puede copiar y dejar listo: el público verá «Próximamente»
 * hasta que se abra la página.
 */
export function ShareLinkCard({
  eyebrow = "Para compartir en redes",
  title,
  description,
  path,
  label = "Copiar enlace",
  hiddenNote,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  path: string;
  label?: string;
  /** Aviso opcional cuando la página todavía no está abierta al público. */
  hiddenNote?: string;
}) {
  const headingId = `compartir-${path.replace(/[^a-z0-9]/gi, "-")}`;
  return (
    <section aria-labelledby={headingId} className="mb-10 rounded-2xl border-2 border-gold/60 bg-gold/10 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">{eyebrow}</p>
          <h2 id={headingId} className="mt-1 font-display text-2xl text-gold-pale">
            {title}
          </h2>
          <p className="mt-2 font-ui text-sm leading-relaxed text-gold-pale/85">
            {description ??
              "Toca el botón, elige la red donde lo vas a pegar (YouTube, Instagram, Facebook, TikTok, WhatsApp…) y el enlace se copia solo. Cada red tiene su propio enlace, así en Estadísticas ves cuántas visitas llegaron de cada una."}
          </p>
          <p className="mt-2 font-ui text-xs text-gold-dim">
            Página pública a la que lleva: <span className="text-gold">zodiacnoirweb.com{path}</span>
          </p>
          {hiddenNote && <p className="mt-2 font-ui text-xs text-gold-pale/80">{hiddenNote}</p>}
        </div>
        <TrackedLinkMenu path={path} label={label} />
      </div>
    </section>
  );
}
