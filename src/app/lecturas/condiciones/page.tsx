import Link from "next/link";
import { getReadingTerms } from "@/lib/reading-terms";
import { formatArgentinaDate } from "@/lib/reading-terms-shared";

export const metadata = {
  title: "Condiciones del servicio de lecturas",
  description: "Condiciones del servicio de lecturas astrológicas personalizadas de Zodiac Noir: entrega, plazos y reembolsos.",
  alternates: { canonical: "/lecturas/condiciones" },
};

// Siempre muestra el PDF vigente: cuando se sube uno nuevo desde el panel, esta página cambia sola.
export const dynamic = "force-dynamic";

export default async function CondicionesLecturasPage() {
  const terms = await getReadingTerms();

  return (
    <div className="mx-auto max-w-4xl px-5 py-16 font-body text-gold-pale/90">
      <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Legal</p>
      <h1 className="mt-2 font-display text-4xl text-gold-pale">Condiciones del servicio de lecturas</h1>

      {terms ? (
        <>
          <p className="mt-3 font-ui text-xs text-gold-dim">
            Versión {terms.version} · Última actualización: {formatArgentinaDate(new Date(terms.updatedAt))}.
          </p>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed">
            Aquí está el documento que rige la compra de lecturas personalizadas: cómo y cuándo se entregan, qué pasa si
            hay un error en los datos y cómo funcionan los reembolsos. Léelo antes de comprar.
          </p>
          <a
            href={terms.url}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring mt-6 inline-block rounded-full bg-gold px-7 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
          >
            Ver o descargar el PDF
          </a>
          <iframe
            src={terms.url}
            title="Condiciones del servicio de lecturas (PDF)"
            className="mt-8 hidden h-[75vh] w-full rounded-2xl border border-gold/20 bg-white md:block"
          />
          <p className="mt-4 font-ui text-xs text-gold-dim md:hidden">
            Si el documento no se muestra en tu pantalla, usa el botón «Ver o descargar el PDF».
          </p>
        </>
      ) : (
        <p className="mt-6 text-lg leading-relaxed">
          Todavía no hay condiciones publicadas. Si tienes dudas sobre una lectura, escríbenos desde la página de{" "}
          <Link href="/contacto" className="text-gold underline hover:text-gold-bright">
            contacto
          </Link>
          .
        </p>
      )}

      <p className="mt-10 font-ui text-sm">
        <Link href="/lecturas" className="text-gold underline hover:text-gold-bright">
          Volver a las lecturas
        </Link>
      </p>
    </div>
  );
}
