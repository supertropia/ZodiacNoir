import Link from "next/link";

// Bloque «Cursos» de la portada. Solo se muestra cuando la página /cursos está abierta
// (se abre o se programa desde el panel, en «Visibilidad»). Los textos se pueden ajustar aquí.
const CURSOS_TEXTS = {
  chip: "Formación",
  title: "Cursos de astrología",
  text: "Aprende astrología a tu ritmo, con la mirada humanista de Zodiac Noir: ejemplos claros, ejercicios y acompañamiento.",
  cta: "Ver los cursos",
  note: "Nuevos cursos cada temporada.",
};

// Estrellas del fondo (puntos blancos y mostaza), iguales a las de los otros bloques oscuros de la portada.
const STARS = [
  "radial-gradient(1.5px 1.5px at 12% 22%, #fff 50%, transparent 51%)",
  "radial-gradient(1px 1px at 78% 18%, #fff 50%, transparent 51%)",
  "radial-gradient(1.5px 1.5px at 55% 72%, #E5A93C 50%, transparent 51%)",
  "radial-gradient(1px 1px at 30% 82%, #fff 50%, transparent 51%)",
  "radial-gradient(1px 1px at 92% 62%, #fff 50%, transparent 51%)",
  "radial-gradient(1px 1px at 42% 10%, #fff 50%, transparent 51%)",
  "radial-gradient(1.5px 1.5px at 8% 70%, #E5A93C 50%, transparent 51%)",
  "radial-gradient(1px 1px at 68% 90%, #fff 50%, transparent 51%)",
].join(", ");

export function HomeCursos() {
  return (
    <section id="cursos" className="mx-auto mt-20 max-w-[1232px] scroll-mt-24 px-4" aria-labelledby="home-cursos">
      <div
        className="flex flex-col gap-7 rounded-[36px] px-6 py-12 text-white sm:px-12 sm:py-14"
        style={{ backgroundColor: "#1B2A4A", backgroundImage: STARS }}
      >
        <div className="flex max-w-[640px] flex-col gap-3.5">
          <div>
            <span className="inline-block rounded-full bg-[#E5A93C] px-3 py-1 font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-[#101A33]">
              {CURSOS_TEXTS.chip}
            </span>
          </div>
          <h2 id="home-cursos" className="font-display text-4xl leading-[1.1] text-white sm:text-[44px]">
            {CURSOS_TEXTS.title}
          </h2>
          <p className="font-body text-lg leading-relaxed text-[#D3D8E6]">{CURSOS_TEXTS.text}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/cursos"
            className="focus-ring inline-block rounded-full bg-[#D9694A] px-[30px] py-[15px] font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#101A33] transition hover:bg-[#E8805F]"
          >
            {CURSOS_TEXTS.cta}
          </Link>
          <span className="font-ui text-sm text-[#D3D8E6]">{CURSOS_TEXTS.note}</span>
        </div>
      </div>
    </section>
  );
}
