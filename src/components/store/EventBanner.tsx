import { getStoreTheme, getThemeBanner } from "@/lib/store-themes";
import { getThemeScene } from "@/lib/store-scenes";
import type { ActiveEvent } from "@/lib/campaign-event";
import { eventOffers } from "@/lib/campaign-event";
import { offerValidityText } from "@/lib/offer-dates";

/**
 * Banner automático del evento encendido en el calendario (Admin › Calendario de campañas).
 * No hace falta subir ninguna imagen: se arma solo con el nombre del evento, los porcentajes de cada categoría, las
 * fechas y una ilustración propia de la ocasión (Papá Noel, los Reyes Magos, corazones, huevos de Pascuas…).
 */
export function EventBanner({ event, ctaHref, ctaLabel }: { event: ActiveEvent; ctaHref?: string; ctaLabel?: string }) {
  const theme = getStoreTheme(event.themeId);
  const colors = getThemeBanner(event.themeId);
  const scene = getThemeScene(event.themeId);
  const offers = eventOffers(event);
  const top = offers.reduce((max, offer) => Math.max(max, offer.pct), 0);
  const headline = event.headline || event.name;
  const subline =
    event.subline || (top > 0 ? `Hasta ${top} % de descuento en tus PDF` : "Mira las ofertas de la temporada");

  return (
    <section
      aria-label={`Campaña: ${event.name}`}
      className="mb-8 overflow-hidden rounded-3xl shadow-xl"
      style={{ background: colors.bg, color: colors.text, ...(colors.font ? { fontFamily: colors.font } : {}) }}
    >
      {theme && <div aria-hidden="true" className="h-2 w-full" style={{ background: theme.strip }} />}
      <div className="px-6 pb-2 pt-9 text-center sm:px-10 sm:pt-12">
        <h2
          className="font-display text-4xl leading-tight sm:text-6xl"
          style={{
            color: colors.text,
            ...(colors.font ? { fontFamily: colors.font, fontWeight: 900, letterSpacing: "0.02em" } : {}),
            ...(colors.upper ? { textTransform: "uppercase" as const } : {}),
          }}
        >
          {headline}
        </h2>
        <p
          className="mt-3 font-body text-xl sm:text-2xl"
          style={{ color: colors.text, opacity: 0.92, ...(colors.font ? { fontFamily: colors.font, fontWeight: 700 } : {}) }}
        >
          {subline}
        </p>
        {offers.length > 0 && (
          <ul className="mt-6 flex flex-wrap justify-center gap-2.5">
            {offers.map((offer) => (
              <li
                key={offer.name}
                className="rounded-full px-4 py-1.5 font-ui text-sm font-bold uppercase tracking-wide shadow-sm"
                style={{ background: colors.chipBg, color: colors.chipText, ...(colors.font ? { fontFamily: colors.font, fontWeight: 800 } : {}) }}
              >
                {offer.pct} % · {offer.name}
              </li>
            ))}
          </ul>
        )}
        {ctaHref && (
          <a
            href={ctaHref}
            className="focus-ring mt-6 inline-block rounded-full px-8 py-3.5 font-ui text-base font-bold uppercase tracking-wide shadow-lg transition hover:scale-[1.03]"
            style={{
              background: colors.chipBg,
              color: colors.chipText,
              ...(colors.font ? { fontFamily: colors.font, fontWeight: 800 } : {}),
            }}
          >
            {ctaLabel ?? "Entrar a la tienda"} <span aria-hidden="true">→</span>
          </a>
        )}
        <p className="mx-auto mt-5 max-w-2xl font-ui text-[13px] leading-snug" style={{ color: colors.text, opacity: 0.88 }}>
          {offerValidityText(event.startsAt, event.endsAt)} (hora de Argentina). Los descuentos valen para los PDF
          descargables de esta tienda, no para compras en Amazon. Si un producto tiene una oferta propia vigente, se aplica esa y no se suma a la de la campaña.
        </p>
      </div>
      {scene && <div aria-hidden="true" className="mt-4 h-40 w-full sm:h-52" dangerouslySetInnerHTML={{ __html: scene }} />}
    </section>
  );
}
