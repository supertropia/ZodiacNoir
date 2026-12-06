import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CopyProtection } from "@/components/CopyProtection";
import { SiteTracker } from "@/components/SiteTracker";
import { ClarityScript } from "@/components/ClarityScript";
import { BuyClickTracker } from "@/components/BuyClickTracker";
import { SessionGuard } from "@/components/SessionGuard";
import { CartProvider } from "@/components/cart/CartProvider";
import { CartFloatingButton } from "@/components/cart/CartFloatingButton";
import { NewsletterOptinSync } from "@/components/NewsletterOptinSync";
import { getCartVisibility } from "@/lib/cart-access";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";

// Sin esto, los navegadores de celular asumen que el sitio está pensado para
// escritorio (~980px de ancho) y lo "achican a la fuerza" para que entre en
// la pantalla, obligando al usuario a pellizcar/zoomear para leer cómodo.
// Con esto, el celular renderiza la página a su ancho real desde el vamos.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://zodiacnoirweb.com"),
  title: {
    default: "Zodiac Noir — Astrología revelada",
    template: "%s · Zodiac Noir",
  },
  description:
    "Astrología, tarot y psicología astrológica escritos por personas para personas: lunaciones, eclipses, aspectos planetarios y guías de los doce signos.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Zodiac Noir",
    description: "Revelando lo invisible. Astrología, tarot y efemérides con criterio editorial.",
    type: "website",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Solo la cuenta de administración puede copiar texto y sacar capturas; el resto (miembros incluidos) no.
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase() ?? null;
  const allowCopy = email === "zodiac.noir1@gmail.com" || isAdminEmail(email);
  // Carrito de compras: oculto para el público hasta que se abra desde Admin › Visibilidad (la administración lo ve siempre).
  const cartVisibility = await getCartVisibility(session?.user?.email);

  return (
    <html lang="es" data-theme="day" data-fontsize="md">
      <head>
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6856045985080711"
          crossOrigin="anonymous"
        ></script>
      </head>
      <body className="bg-velvet min-h-screen font-body">
        <CopyProtection allowCopy={allowCopy} />
        <ClarityScript skip={allowCopy} />
        <Providers>
          <CartProvider visibility={cartVisibility} loggedIn={Boolean(session?.user?.email)} serverNow={Date.now()}>
            <SiteTracker />
            <BuyClickTracker />
            <SessionGuard />
            <Header />
            <main>{children}</main>
            <Footer />
            <CartFloatingButton />
            <NewsletterOptinSync loggedIn={Boolean(session?.user?.email)} />
          </CartProvider>
        </Providers>
      </body>
    </html>
  );
}
