"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

// Microsoft Clarity (gratis): mapas de calor, hasta dónde baja la gente y grabaciones de sesiones.
// El identificador del proyecto se carga en Vercel como NEXT_PUBLIC_CLARITY_ID. Si no está, no se carga nada.
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID;

/**
 * No muestra nada. `skip` es true para la cuenta de administración, así tus propias visitas no ensucian los datos.
 * Tampoco se carga dentro del panel de administración.
 */
export function ClarityScript({ skip }: { skip: boolean }) {
  const pathname = usePathname();
  if (!CLARITY_ID || skip) return null;
  if (pathname?.startsWith("/admin")) return null;

  return (
    <Script id="clarity-init" strategy="afterInteractive">
      {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",${JSON.stringify(CLARITY_ID)});`}
    </Script>
  );
}
