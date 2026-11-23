import Link from "next/link";
import { HomeSubscribeForm } from "@/components/home/HomeSubscribeForm";
import { signsConMuestra } from "@/lib/guia-muestra";

// Bloque reutilizable «Siguiente paso»: invita al producto relacionado y al newsletter.
// Se inserta a mitad del artículo (variant "mid", con formulario) y al final (variant "end", solo el producto,
// porque justo debajo ya está la tarjeta del newsletter). Se puede usar en cualquier otra página.

export type NextStepProduct = { slug: string; title: string; price?: string | null };

function isGuia(title: string): boolean {
  return /gu[ií]a/i.test(title) && /2027/.test(title);
}

export async function NextStep({
  product,
  variant = "mid",
  idSuffix = "",
}: {
  product: NextStepProduct | null;
  variant?: "mid" | "end";
  /** Para que los campos de correo no repitan el mismo id si el bloque aparece dos veces en la página. */
  idSuffix?: string;
}) {
  const showForm = variant === "mid";
  if (!product && !showForm) return null;
  const giftSigns = showForm ? await signsConMuestra() : [];
  const gift = giftSigns.length > 0;

  return (
    <aside
      aria-label="Siguiente paso"
      className="my-10 rounded-3xl border border-gold/30 bg-noir-surface/60 px-6 py-7 sm:px-8"
    >
      <p className="font-ui text-xs font-bold uppercase tracking-[0.18em] text-gold-dim">Siguiente paso</p>

      {product && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 basis-60">
            <p className="font-display text-xl leading-snug text-gold-pale">
              {isGuia(product.title) ? "Lleva esta lectura a todo tu año" : "Para seguir profundizando"}
            </p>
            <p className="mt-1 font-body text-base leading-relaxed text-gold-pale/80">
              {product.title}
              {product.price ? ` · ${product.price}` : ""}
              {isGuia(product.title) ? " · descarga inmediata" : ""}
            </p>
          </div>
          <Link
            href={`/tienda/${product.slug}`}
            data-cta="siguiente-paso-guia"
            className="focus-ring inline-block shrink-0 rounded-full bg-[#D9694A] px-[26px] py-[13px] font-ui text-sm font-bold uppercase tracking-[0.08em] text-[#101A33] transition hover:bg-[#E8805F]"
          >
            {isGuia(product.title) ? "Quiero mi guía" : "Ver el producto"}
          </Link>
        </div>
      )}

      {showForm ? (
        <div className={product ? "mt-6 border-t border-gold/15 pt-6" : "mt-3"}>
          <p className="font-body text-base leading-relaxed text-gold-pale/85">
            {gift
              ? "O empieza gratis: suscríbete al newsletter de los viernes y te enviamos un adelanto de tu signo de la Guía Astrológica 2027."
              : "O empieza gratis: suscríbete al newsletter de los viernes, con los eventos astrológicos de la semana siguiente."}
          </p>
          <div className="mt-3">
            <HomeSubscribeForm
              id={`siguiente-paso-email${idSuffix}`}
              button={gift ? "Quiero mi adelanto gratis" : "Suscribirme gratis"}
              variant="light"
              signs={gift ? giftSigns : undefined}
            />
          </div>
        </div>
      ) : (
        <p className="mt-4 font-ui text-sm text-gold-dim">
          Si prefieres empezar gratis, suscríbete al newsletter en el recuadro de aquí abajo.
        </p>
      )}
    </aside>
  );
}
