import Link from "next/link";
import { prisma, safeQuery } from "@/lib/prisma";
import { signs, getSign } from "@/data/signs";
import { formatPublicationDateTime } from "@/lib/publication";
import { getSignContentStatus, type SignContentStatus } from "@/lib/sign-content";
import { ShareLinkCard } from "@/components/admin/ShareLinkCard";
import { TrackedLinkMenu } from "@/components/admin/TrackedLinkMenu";

export const metadata = { title: "Signos · Panel" };
export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<SignContentStatus, { label: string; className: string; help: string }> = {
  empty: {
    label: "Sin contenido",
    className: "bg-gold/10 text-gold-dim",
    help: "La web muestra la ficha simple.",
  },
  draft: {
    label: "Borrador",
    className: "bg-gold/15 text-gold-dim",
    help: "Hay texto guardado, pero la web sigue mostrando la ficha simple.",
  },
  scheduled: {
    label: "Programado",
    className: "bg-gold/25 text-gold-bright",
    help: "Se publicará solo en la fecha elegida.",
  },
  published: {
    label: "Publicado",
    className: "bg-green-800/40 text-green-300",
    help: "La web muestra la página con formato de artículo.",
  },
};

export default async function AdminSignsPage({
  searchParams,
}: {
  searchParams?: { guardado?: string; quitado?: string };
}) {
  const rows = await safeQuery(() =>
    prisma.signContent.findMany({
      select: { slug: true, published: true, publishedAt: true, updatedAt: true, title: true, isPremium: true },
    })
  );
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const now = new Date();

  const savedSign = searchParams?.guardado ? getSign(searchParams.guardado) : undefined;
  const removedSign = searchParams?.quitado ? getSign(searchParams.quitado) : undefined;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-3xl text-gold-pale">Signos</h1>
        <p className="mt-2 max-w-2xl font-body text-lg text-gold-pale/80">
          Aquí completas la página de cada signo con el mismo formato de los artículos: portada, texto, video, preguntas
          frecuentes y SEO. Mientras un signo no tenga contenido publicado, la web sigue mostrando su ficha simple. El
          bloque «Los doce signos» de la portada y del índice no cambia.
        </p>
      </header>

      <ShareLinkCard
        title="Comparte el enlace de la página de signos"
        path="/signos"
        label="Copiar enlace de signos"
        description="Toca el botón, elige la red donde lo vas a pegar (YouTube, Instagram, Facebook, TikTok, WhatsApp…) y el enlace se copia solo. Cada red tiene su propio enlace, así en Estadísticas ves cuántas visitas llegaron de cada una. Más abajo, cada signo tiene su propio botón para copiar su enlace."
      />

      {savedSign && (
        <div role="status" className="rounded-lg border border-green-700/50 bg-green-800/20 px-4 py-3 font-ui text-sm text-green-300">
          ✓ Se guardó el contenido de {savedSign.name}.
        </div>
      )}
      {removedSign && (
        <div role="status" className="rounded-lg border border-gold/40 bg-gold/10 px-4 py-3 font-ui text-sm text-gold-pale">
          Se borró el contenido de {removedSign.name}: la página vuelve a mostrar la ficha simple.
        </div>
      )}

      <ul className="grid gap-4 sm:grid-cols-2">
        {signs.map((sign) => {
          const row = bySlug.get(sign.slug) ?? null;
          const status = getSignContentStatus(row, now);
          const style = STATUS_STYLES[status];
          return (
            <li key={sign.slug} className="rounded-xl border border-gold/15 bg-noir-surface/40 p-5">
              <div className="flex items-start gap-4">
                <span className="font-display text-4xl text-gold">{sign.glyph}</span>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 font-ui text-xs uppercase tracking-wide ${style.className}`}>
                      {style.label}
                    </span>
                    {row?.isPremium && (
                      <span className="rounded-full bg-gold px-2.5 py-0.5 font-ui text-xs font-semibold uppercase tracking-wide text-noir-bg">
                        Miembros
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-xl text-gold-pale">{sign.name}</h2>
                  <p className="font-ui text-xs text-gold-dim">/signos/{sign.slug}</p>
                  <p className="mt-2 font-ui text-xs text-gold-dim">{style.help}</p>
                  {row && (status === "published" || status === "scheduled") && row.publishedAt && (
                    <p className="mt-1 font-ui text-xs text-gold-dim">
                      {status === "scheduled" ? "Se publica: " : "Publicado: "}
                      {formatPublicationDateTime(row.publishedAt)}
                    </p>
                  )}
                  {row && (
                    <p className="mt-1 font-ui text-xs text-gold-dim">
                      Última edición: {formatPublicationDateTime(row.updatedAt)}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Link
                  href={`/admin/signos/${sign.slug}`}
                  className="focus-ring rounded-full bg-gold px-5 py-2 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
                >
                  {status === "empty" ? "Crear contenido" : "Editar"}
                </Link>
                <Link
                  href={`/signos/${sign.slug}`}
                  target="_blank"
                  className="font-ui text-xs uppercase tracking-wide text-gold-dim underline hover:text-gold"
                >
                  Ver en la web ↗
                </Link>
                <TrackedLinkMenu path={`/signos/${sign.slug}`} label="Copiar enlace" />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
