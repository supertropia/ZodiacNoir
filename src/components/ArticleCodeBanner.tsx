import { getPublicArticleCodeBanner } from "@/lib/article-code-banner";
import { CopyCodeButton } from "@/components/CopyCodeButton";

const dateFormat = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" });

/**
 * Banner del final de los artículos con un código de descuento. Se configura en Panel › Códigos de descuento.
 * Si el código se apaga, vence o se agota, el banner desaparece solo.
 */
export async function ArticleCodeBanner() {
  const banner = await getPublicArticleCodeBanner();
  if (!banner) return null;

  return (
    <section
      aria-labelledby="article-code-title"
      className="mt-8 rounded-3xl border-2 border-gold/60 bg-gold/10 px-6 py-8 text-center sm:px-10"
    >
      <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Un regalo para ti</p>
      <h2 id="article-code-title" className="mt-2 font-display text-2xl text-gold-pale sm:text-3xl">
        {banner.title}
      </h2>
      <p className="mx-auto mt-3 max-w-xl font-body text-lg leading-relaxed text-gold-pale/90">{banner.text}</p>
      <div className="mt-5">
        <CopyCodeButton code={banner.code} />
      </div>
      <p className="mt-3 font-ui text-xs text-gold-dim">
        Escríbelo en el campo «código de descuento» antes de pagar. Vale para los PDF descargables de la tienda y para las lecturas; no para compras en Amazon.
        {banner.endsAt ? ` Válido hasta el ${dateFormat.format(banner.endsAt)}.` : ""}
      </p>
    </section>
  );
}
