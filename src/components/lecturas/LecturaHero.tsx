// Banner comercial de cada lectura: texto claro con botón a la izquierda y, a la derecha, la ilustración en un medallón
// con una tablet vertical que muestra una página del informe. En el celular el arte pasa debajo del texto.
// Los colores son los de la portada del sitio.

const TONES = [
  "linear-gradient(160deg, #3B5C94, #18264A)", // azul
  "linear-gradient(160deg, #B85434, #682614)", // terracota oscuro
  "linear-gradient(160deg, #8A5A0C, #4B3006)", // mostaza oscuro
];

export function LecturaHero({
  name,
  kicker,
  coverImage,
  coverAlt,
  pageImage,
  toneIndex,
  ctaLabel = "Solicitar mi lectura",
  onCta,
  ctaId,
}: {
  /** Nombre de la lectura: es el título de la tarjeta. */
  name: string;
  /** Frase corta que va debajo del titular (por ejemplo, «Tu mapa interior»). */
  kicker: string;
  coverImage: string;
  coverAlt: string;
  /** Página del informe que va dentro de la tablet (la tercera imagen de ejemplo). Sin imagen, no se muestra la tablet. */
  pageImage: string | null;
  toneIndex: number;
  ctaLabel?: string;
  onCta: () => void;
  ctaId: string;
}) {
  return (
    <div
      className="overflow-hidden rounded-3xl p-6 text-white sm:p-8 md:flex md:items-center md:justify-between md:gap-4"
      style={{ background: TONES[toneIndex % TONES.length] }}
    >
      <div className="md:min-w-0 md:flex-1">
      <p className="font-ui text-sm font-bold uppercase tracking-[0.18em] text-white">{name}</p>
      <div aria-hidden="true" className="mt-3 h-[3px] w-14 rounded-full bg-[#E5A93C]" />
      <p className="mt-5 font-ui text-3xl font-bold leading-[1.1] sm:text-[40px]">
        Solicita tu lectura
        <br />
        personalizada
      </p>
      <p className="mt-3 font-ui text-base text-white/95 sm:text-lg">{kicker}</p>
      <button
        type="button"
        onClick={onCta}
        data-cta={ctaId}
        className="focus-ring mt-6 inline-flex min-h-[52px] items-center gap-3 rounded-full bg-[#FBF1DB] px-7 py-3 font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#101A33] transition hover:bg-white"
      >
        {ctaLabel}
        <span aria-hidden="true" className="text-lg leading-none">→</span>
      </button>
      <p className="mt-3 font-ui text-xs text-white/90">Informe en PDF · Entrega por correo</p>
      </div>

      {/* Medallón con la ilustración y tablet vertical con una página del informe, juntos y centrados */}
      <div className="relative mx-auto mt-7 h-[250px] w-[330px] max-w-full md:mx-0 md:mt-0 md:h-[300px] md:w-[400px] md:shrink-0">
        <div
          className={`absolute top-0 h-[220px] w-[220px] overflow-hidden rounded-full border-[6px] border-[#FBF1DB] bg-[#F6EFE4] md:h-[270px] md:w-[270px] ${
            pageImage ? "left-0" : "left-1/2 -translate-x-1/2"
          }`}
          style={{ boxShadow: "0 22px 36px rgba(0,0,0,0.45)" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coverImage} alt={coverAlt} loading="lazy" className="h-full w-full scale-[1.2] object-cover object-center" />
        </div>
        {pageImage && (
          <div
            aria-hidden="true"
            className="absolute bottom-0 right-0 h-[216px] w-[160px] rotate-[5deg] rounded-[20px] bg-[#0b0b10] p-[8px] md:h-[270px] md:w-[200px]"
            style={{ boxShadow: "0 24px 38px rgba(0,0,0,0.55), inset 0 0 0 1.5px #2c2c36" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pageImage} alt="" loading="lazy" className="h-full w-full rounded-[12px] bg-white object-cover object-top" />
          </div>
        )}
      </div>
    </div>
  );
}
