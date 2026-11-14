import { NewsletterForm } from "@/components/NewsletterForm";
import { ShareButtons } from "@/components/ShareButtons";
import { pageMetadata } from "@/lib/page-seo";

const SITE_URL = process.env.NEXTAUTH_URL || "https://zodiacnoirweb.com";

// Enlace que se comparte desde esta página: lleva la etiqueta «recomendado», así las personas que se suscriben
// gracias a una recomendación se cuentan aparte en las estadísticas del panel.
const SHARE_URL = `${SITE_URL}/newsletter?utm_source=recomendado&utm_medium=compartido`;

export async function generateMetadata() {
  return pageMetadata("newsletter", {
  title: "Newsletter semanal",
  description:
    "Suscríbete al Newsletter semanal de Zodiac Noir: un correo cada Viernes, sin spam: El resumen astrológico y mundano de la semana con las lunaciones, retrogradaciones y efemérides que importan, y una lectura de fondo.",
  alternates: { canonical: "/newsletter" },
  openGraph: {
    title: "Newsletter semanal de Zodiac Noir",
    description: " El resumen Astrológico y mundano, Las lunaciones y retrogradaciones, antes de que sucedan. Un correo todos los Viernes, sin spam.",
    url: "/newsletter",
    siteName: "Zodiac Noir",
    type: "website",
    locale: "es_LA",
  },
  });
}

export default function NewsletterPage() {
  return (
    <div className="mx-auto max-w-2xl px-5 py-16 sm:py-24">
      <div className="rounded-3xl border border-gold/25 bg-noir-surface/50 p-8 text-center sm:p-14">
        <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">El boletín</p>
        <h1 className="mx-auto mt-3 max-w-xl font-display text-3xl text-gold-pale sm:text-4xl">
          Las lunaciones y retrogradaciones, antes de que sucedan
        </h1>
        <p className="mx-auto mt-4 max-w-md font-body text-lg text-gold-pale/80">
          El resumen Astrológico y mundano, Las lunaciones y retrogradaciones, antes de que sucedan. 
          Un correo todos los Viernes, sin spam Déjanos tu correo y te
          sumamos.
        </p>
        <div className="mt-8 flex justify-center">
          <NewsletterForm />
        </div>
        <p className="mt-6 font-ui text-xs text-gold-dim">Es gratis y puedes darte de baja cuando quieras.</p>
      </div>

      <section
        aria-labelledby="compartir-boletin"
        className="mt-8 rounded-3xl border border-gold/25 bg-gold/5 p-8 text-center sm:p-10"
      >
        <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Pásalo</p>
        <h2 id="compartir-boletin" className="mt-2 font-display text-2xl text-gold-pale">
          ¿Conoces a alguien a quien le encantaría?
        </h2>
        <p className="mx-auto mt-3 max-w-md font-body text-lg text-gold-pale/80">
          Comparte el boletín con quien disfrute de la astrología. Elige dónde enviarlo o copia el enlace.
        </p>
        <div className="mt-6 flex justify-center">
          <ShareButtons url={SHARE_URL} title="Boletín de Zodiac Noir: las lunaciones y retrogradaciones, antes de que sucedan" />
        </div>
      </section>
    </div>
  );
}
