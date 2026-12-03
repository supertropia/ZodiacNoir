import Link from "next/link";
import { NewsletterImagesManager } from "@/components/admin/NewsletterImagesManager";

export const metadata = { title: "Imágenes y PDF del newsletter · Panel" };
export const dynamic = "force-dynamic";

export default function AdminNewsletterImagesPage() {
  const siteUrl = (process.env.NEXTAUTH_URL || "https://zodiacnoirweb.com").replace(/\/$/, "");

  return (
    <div>
      <Link href="/admin/newsletter" className="font-ui text-xs uppercase tracking-wide text-gold hover:text-gold-bright">
        ← Volver al newsletter
      </Link>
      <h1 className="mt-3 font-display text-3xl text-gold-pale">Imágenes y PDF del newsletter</h1>
      <p className="mb-8 mt-2 max-w-2xl font-body text-lg text-gold-pale/85">
        Aquí subes las imágenes y los PDF de cada newsletter, una carpeta por envío. Cada archivo tiene su enlace listo para copiar, y
        cada carpeta tiene un botón que copia la lista completa para pasársela a quien arma el correo. Los archivos se ven en una
        dirección que siempre empieza con {siteUrl}/emails/img/
      </p>
      <NewsletterImagesManager siteUrl={siteUrl} />
    </div>
  );
}
