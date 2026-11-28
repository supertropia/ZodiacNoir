import Link from "next/link";
import { ComingSoonCountdown } from "@/components/ComingSoonCountdown";
import { ComingSoonForm } from "@/components/ComingSoonForm";
import { formatArDateTime, type PageKey } from "@/lib/page-visibility-shared";

const COPY: Record<
  PageKey,
  { eyebrow: string; text: string; formIntro: string; messageLabel: string; messagePlaceholder: string }
> = {
  lecturas: {
    eyebrow: "Lecturas personalizadas",
    text: "Estamos preparando nuestras lecturas personalizadas. Mientras tanto, puedes seguir explorando el sitio.",
    formIntro: "¿Quieres reservar tu lectura o hacer una consulta? Déjanos tu correo y te escribimos apenas abramos.",
    messageLabel: "Reserva o consulta",
    messagePlaceholder: "Cuéntanos qué lectura te interesa o qué quieres consultar",
  },
  comunidad: {
    eyebrow: "Comunidad Zodiac Noir",
    text: "Estamos preparando un espacio para miembros donde compartir procesos, creaciones y ejercicios de arteterapia. Mientras tanto, puedes seguir explorando el sitio.",
    formIntro: "Déjanos tu correo y te avisamos apenas abramos la Comunidad.",
    messageLabel: "Consulta",
    messagePlaceholder: "Si tienes alguna pregunta, escríbela aquí",
  },
  cursos: {
    eyebrow: "Cursos Zodiac Noir",
    text: "Estamos preparando nuestros cursos de astrología. Mientras tanto, puedes seguir explorando el sitio.",
    formIntro: "Déjanos tu correo y te avisamos apenas abramos los cursos.",
    messageLabel: "Consulta",
    messagePlaceholder: "Cuéntanos qué te gustaría aprender o qué quieres consultar",
  },
  carrito: {
    eyebrow: "Carrito de compras",
    text: "Estamos preparando el carrito de compras. Mientras tanto, puedes seguir explorando la tienda.",
    formIntro: "Déjanos tu correo y te avisamos apenas esté listo.",
    messageLabel: "Consulta",
    messagePlaceholder: "Si tienes alguna pregunta, escríbela aquí",
  },
};

/**
 * Pantalla "Próximamente" de una página cerrada. Si la página está programada, muestra la fecha y una cuenta
 * regresiva que la abre sola al llegar la hora. Siempre ofrece dejar el correo para reservas y consultas.
 */
export function ComingSoon({ pageKey, publishAt }: { pageKey: PageKey; publishAt: Date | null }) {
  const copy = COPY[pageKey];
  return (
    <div className="mx-auto max-w-2xl px-5 py-20 text-center">
      <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">{copy.eyebrow}</p>
      <h1 className="mt-4 font-display text-4xl text-gold-pale sm:text-5xl">
        Muy <span className="italic text-gold">pronto</span>
      </h1>
      <p className="mt-6 font-body text-xl leading-relaxed text-gold-pale/85">{copy.text}</p>

      {publishAt && (
        <div className="mt-8">
          <p className="mb-4 font-ui text-sm text-gold-pale/85">
            Abrimos el <strong className="text-gold">{formatArDateTime(publishAt)}</strong> (hora de Buenos Aires)
          </p>
          <ComingSoonCountdown targetIso={publishAt.toISOString()} serverNowIso={new Date().toISOString()} />
        </div>
      )}

      <div className="mt-10 rounded-2xl border border-gold/25 bg-noir-surface/50 p-6">
        <p className="mb-5 font-body text-lg text-gold-pale/90">{copy.formIntro}</p>
        <ComingSoonForm pageKey={pageKey} messageLabel={copy.messageLabel} messagePlaceholder={copy.messagePlaceholder} />
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/blog"
          className="focus-ring rounded-full border border-gold/50 px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-gold transition hover:bg-gold/10"
        >
          Explorar el blog
        </Link>
        <Link
          href="/efemerides"
          className="focus-ring rounded-full border border-gold/50 px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-gold transition hover:bg-gold/10"
        >
          Ver efemérides
        </Link>
      </div>
    </div>
  );
}
