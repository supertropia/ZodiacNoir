import type { Metadata } from "next";
import { SocialLinks } from "@/components/SocialLinks";
import { pageMetadata } from "@/lib/page-seo";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata("sobre-nosotros", {
    title: "Quién soy",
    description:
      "Astrología humanista y junguiana, tarot y arteterapia: quién escribe en Zodiac Noir, el camino que me trajo hasta aquí y cómo trabajo el contenido.",
    alternates: { canonical: "/sobre-nosotros" },
  });
}

const CREDENTIALS = [
  "Astrología humanista y junguiana, especializada en despliegue temporal (tránsitos)",
  "Formación en Counseling",
  "Estudios de Psicología",
  "Cábala",
  "Tarot — mazo favorito: Rider-Waite-Smith",
  "Psicología junguiana",
  "Arteterapia",
];

// Mismo ritmo de lectura que el newsletter: letra de 17 px, interlineado amplio y aire entre párrafos.
const P = "text-[17px] leading-[1.85] text-gold-pale";
const LABEL = "mb-3 font-ui text-xs font-bold uppercase tracking-[2px] text-gold-dim";

export default function AboutPage() {
  return (
    <section className="mx-auto max-w-3xl px-5 pb-20 pt-16">
      <header className="text-center">
        <p className="font-ui text-xs font-bold uppercase tracking-[3px] text-gold-dim">El cielo como espejo</p>
        <h1 className="mt-4 font-display text-[34px] font-bold leading-[1.15] text-gold-pale">Quién soy</h1>
        <div className="mx-auto mt-5 h-[3px] w-14 rounded-sm bg-[rgb(var(--c-accent))]" aria-hidden="true" />
      </header>

      <div className="mt-12 space-y-6 font-body">
        <p className={P}>
          Soy <strong>Zodiac Noir</strong>, y este espacio es, ante todo, una forma de pensar la astrología con seriedad:
          sin promesas vacías ni horóscopos de relleno.
        </p>
        <p className={P}>
          Soy astróloga y, si tuviera que ponerme una etiqueta, me siento cómoda con lo que hoy se conoce como astrología
          humanista, y yo agregaría <em>junguiana</em>. Me especializo en el despliegue temporal: cómo se despliegan los
          tránsitos y los ciclos planetarios en la vida real de una persona, y no solo en el papel.
        </p>
      </div>

      <div className="mt-12 border-l-4 border-gold pl-5 font-body">
        <p className={LABEL}>Por qué Zodiac Noir</p>
        <div className="space-y-6">
          <p className={P}>
            Me gusta el nombre: suena misterioso, y encontré en él un juego de palabras muy en sintonía con mi trabajo.
            Combina <em>zodiac</em> (el zodíaco, el círculo simbólico de los doce signos y de la astrología) con{" "}
            <em>noir</em>, un término francés que significa «negro» y que remite al cine negro, al misterio, a lo sombrío y a
            lo introspectivo.
          </p>
          <p className={P}>
            Apunta a una lectura menos superficial o meramente predictiva del zodíaco, y más centrada en la sombra, los
            procesos inconscientes, las crisis, los ciclos de transformación y las verdades incómodas que rara vez se
            trabajan en la astrología popular.
          </p>
        </div>
      </div>

      <div className="mt-12 border-l-4 border-[rgb(var(--c-accent))] pl-5 font-body">
        <p className={LABEL}>Mi camino</p>
        <div className="space-y-6">
          <p className={P}>
            Estudié muchas cosas a lo largo de mi vida hasta encontrar mi rumbo. Pasé por la biología, la bioquímica y la
            computación, hasta que por fin me animé a estudiar Psicología. Ahí empecé a formarme en arteterapia y en
            counseling, sumando siempre herramientas para acompañar a otra persona en su proceso.
          </p>
          <p className={P}>
            Así me adentré de lleno en la psicología junguiana, y recién ahí me encontré con la astrología, la Cábala, el
            Reiki, el tarot y los mitos. Ese camino me fue ampliando los horizontes y me sacó de lo estrictamente
            académico, para tratar de entender cómo se entretejen los hilos de la realidad. Sigo profundizando en busca de
            ese gran saber, entendiendo que no se puede aprender absolutamente todo.
          </p>
          <p className={P}>
            Esa formación cambió por completo mi forma de leer una carta natal: dejé de buscar certezas y empecé a buscar
            preguntas útiles. Cábala, psicología junguiana y arteterapia son tres caminos distintos que terminan en el
            mismo lugar: el símbolo como herramienta para entendernos.
          </p>
          <p className={P}>
            También soy tarotista. Mi mazo favorito es el <em>Rider-Waite-Smith</em>, el clásico de los clásicos, el que
            enseña a leer antes de enseñar a interpretar. Colecciono oráculos: me fascina la simbología en todas sus
            formas, y cada mazo nuevo es, para mí, un sistema de significado distinto para explorar.
          </p>
          <p className={P}>
            A veces siento que tengo 90 años, aunque recién esté llegando a los 40. Siempre formándome, siempre aprendiendo
            más.
          </p>
        </div>
      </div>

      <div className="mt-12 border-l-4 border-[rgb(var(--c-focus))] pl-5 font-body">
        <p className={LABEL}>Mis maestros</p>
        <div className="space-y-6">
          <p className={P}>
            Mis influencias fundamentales en astrología son <strong>Liz Greene</strong>, <strong>Howard Sasportas</strong>,{" "}
            <strong>Eloy Dumon</strong>, <strong>Eugenio Carutti</strong> y <strong>Alejandro Lodi</strong>.
          </p>
          <p className={P}>
            Además de los libros, gracias a internet sigo con los ojos muy abiertos a astrólogos contemporáneos. Los
            recomiendo muchísimo, porque para mí son grandes maestros y les debo todo mi respeto y mi humildad:{" "}
            <strong>José Millán</strong>, <strong>Fernando Roverano</strong>, <strong>Kristof Willemsen</strong>,{" "}
            <strong>Jesús Gabriel Gutiérrez</strong> y <strong>Ava Astrología</strong>.
          </p>
        </div>
      </div>

      <div className="mt-12 border-l-4 border-gold pl-5 font-body">
        <p className={LABEL}>Hacia dónde voy</p>
        <div className="space-y-6">
          <p className={P}>
            Mis próximos pasos están encaminados a difundir lo aprendido: de nada sirve quedarme con lo que sé si no puedo
            compartirlo. Por eso creé un canal de YouTube y esta web, y este año me animé a publicar por cuenta propia
            varios libros.
          </p>
          <p className={P}>
            Si mi propuesta resuena, me gustaría crear una comunidad global de personas interesadas en la astrología
            profunda, que integre rituales, mitos, psicología y arteterapia, porque cada una de esas partes forma mi manera
            de pensar y de entender la astrología. Será un placer que formes parte de ese mundo.
          </p>
          <p className={P}>
            De a poco me voy animando a mostrarme, y no es nada fácil: las palabras se me dan bien, pero mostrarme me cuesta
            un poco más. Me muestro así, como esta mezcla rara de cosas que soy. Por eso, si estás leyendo esto ahora, tal
            como seguramente te sucede a ti también, me encuentras en medio de un proceso.
          </p>
          <p className="text-center text-[22px] font-bold leading-[1.4] text-gold-pale">Nos acompañamos.</p>
        </div>
      </div>

      <div className="mt-12 border-l-4 border-[rgb(var(--c-accent))] pl-5 font-body">
        <p className={LABEL}>Cómo trabajo</p>
        <div className="space-y-6">
          <p className={P}>
            Todo el contenido de Zodiac Noir está firmado con este mismo nombre. Los datos astronómicos (fechas de
            lunaciones, eclipses y retrogradaciones) se contrastan contra efemérides públicas antes de publicarse. La
            interpretación astrológica siempre se presenta como eso, una lente de lectura simbólica, y no como un hecho
            verificable.
          </p>
          <p className={P}>
            En el nuevo mundo de la IA, uso herramientas para agilizar las cuestiones digitales: imágenes, reels y todo lo
            que ayude a que este espacio llegue a más personas.
          </p>
        </div>
      </div>

      <div className="mt-14 rounded-2xl border border-gold/15 bg-noir-surface/40 p-7">
        <h2 className="font-display text-xl text-gold-pale">Formación</h2>
        <ul className="mt-4 space-y-2.5">
          {CREDENTIALS.map((item) => (
            <li key={item} className="flex items-start gap-2.5 font-body text-base leading-relaxed text-gold-pale/90">
              <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-gold" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-12">
        <h2 className="font-display text-xl text-gold-pale">Puedes encontrarme en mis redes</h2>
        <p className="mt-2 font-body text-base leading-relaxed text-gold-dim">
          Videos en YouTube, el podcast en Spotify y el día a día en Instagram.
        </p>
        <div className="mt-5">
          <SocialLinks variant="full" />
        </div>
      </div>
    </section>
  );
}
