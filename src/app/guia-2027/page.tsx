import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HomeStar, toHomeProduct, type HomeProduct } from "@/components/home/HomeSections";
import { loadStoreCatalog } from "@/lib/store-catalog";
import { signsConMuestra } from "@/lib/guia-muestra";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Guía Astrológica 2027 · Adelanto gratis",
  description:
    "El año 2027 explicado signo por signo y mes a mes. Pide gratis las primeras páginas de tu signo por correo o llévate la guía completa.",
  alternates: { canonical: "/guia-2027" },
};

// Página propia de la Guía Astrológica 2027: muestra el mismo bloque de la portada (portada del libro, precio,
// botón de compra y formulario del adelanto gratis), para poder compartir un enlace que lleve directo aquí.
export default async function Guia2027Page() {
  let star: HomeProduct | null = null;
  try {
    const catalog = await loadStoreCatalog(null);
    const products = catalog.products.map(toHomeProduct);
    star = products.find((p) => /gu[ií]a/i.test(p.title) && /2027/.test(p.title)) ?? null;
  } catch {
    star = null;
  }
  if (!star) notFound();

  const giftSigns = await signsConMuestra();

  return (
    <div className="pb-20">
      <HomeStar product={star} giftSigns={giftSigns} />
    </div>
  );
}
