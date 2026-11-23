import { GuiaMuestraManager } from "@/components/admin/GuiaMuestraManager";
import { getGuiaMuestraUrls } from "@/lib/guia-muestra";
import { signs } from "@/data/signs";

export const metadata = { title: "Adelantos de la guía · Panel" };
export const dynamic = "force-dynamic";

export default async function AdminGuiaMuestraPage() {
  const urls = await getGuiaMuestraUrls();
  const rows = signs.map((s) => ({ slug: s.slug, name: s.name, glyph: s.glyph, url: urls[s.slug] ?? null }));

  return (
    <div>
      <h1 className="font-display text-3xl text-gold-pale">Adelantos de la Guía Astrológica 2027</h1>
      <p className="mb-8 mt-2 max-w-2xl font-body text-lg text-gold-pale/85">
        El regalo de bienvenida: quien se suscribe al newsletter elige su signo y recibe por correo un PDF corto con las primeras
        páginas de su signo (no el capítulo completo). Sube aquí un PDF por signo. En cuanto haya al menos uno, la portada y los
        artículos ofrecen el regalo solos; puedes empezar con unos pocos y sumar el resto después.
      </p>
      <GuiaMuestraManager initial={rows} />
    </div>
  );
}
