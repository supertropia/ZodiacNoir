import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { ComingSoon } from "@/components/ComingSoon";
import { getPageState } from "@/lib/page-visibility";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const state = await getPageState("cursos");
  return {
    title: "Cursos",
    description: "Cursos de astrología de Zodiac Noir: aprende a tu ritmo, con ejemplos claros y mirada humanista.",
    alternates: { canonical: "/cursos" },
    // Mientras la página esté cerrada no tiene que aparecer en Google.
    ...(state.live ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function CursosPage() {
  // Cursos oculta o programada (todavía no llegó la hora): el público ve "Próximamente".
  // La administración ve la página completa para revisarla.
  const session = await getServerSession(authOptions);
  const pageState = await getPageState("cursos");
  const isAdmin = isAdminEmail(session?.user?.email);
  if (!pageState.live && !isAdmin) {
    return <ComingSoon pageKey="cursos" publishAt={pageState.mode === "scheduled" ? pageState.publishAt : null} />;
  }

  return (
    <section className="mx-auto max-w-4xl px-5 py-16">
      {!pageState.live && (
        <div role="status" className="mb-8 rounded-lg border border-gold/40 bg-gold/10 px-4 py-3 font-ui text-sm text-gold-pale">
          Vista de administración: esta página todavía está cerrada para el público (ven «Próximamente»). Se abre desde{" "}
          <Link href="/admin/visibilidad" className="underline">
            Visibilidad
          </Link>
          .
        </div>
      )}

      <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Formación</p>
      <h1 className="mt-3 font-display text-4xl text-gold-pale">Cursos de astrología</h1>
      <p className="mt-4 max-w-2xl font-body text-lg leading-relaxed text-gold-pale/80">
        Aprende astrología a tu ritmo, con la mirada humanista de Zodiac Noir: ejemplos claros, ejercicios y acompañamiento.
      </p>

      <div className="mt-12 rounded-2xl border border-gold/25 bg-noir-surface/50 p-8 text-center">
        <h2 className="font-display text-2xl text-gold-pale">Estamos armando el primer curso</h2>
        <p className="mx-auto mt-3 max-w-xl font-body text-lg leading-relaxed text-gold-pale/85">
          Mientras tanto, puedes seguir aprendiendo con el blog y los materiales de la tienda, y recibir las novedades en el
          newsletter.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/blog"
            className="focus-ring rounded-full border border-gold/50 px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-gold transition hover:bg-gold/10"
          >
            Explorar el blog
          </Link>
          <Link
            href="/tienda"
            className="focus-ring rounded-full border border-gold/50 px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-gold transition hover:bg-gold/10"
          >
            Ver la tienda
          </Link>
          <Link
            href="/newsletter"
            className="focus-ring rounded-full border border-gold/50 px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-gold transition hover:bg-gold/10"
          >
            Suscribirme al newsletter
          </Link>
        </div>
      </div>
    </section>
  );
}
