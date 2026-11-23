"use client";

import { useEffect } from "react";
import { getAttribution } from "@/components/SiteTracker";

type Method = "mercadopago" | "paypal" | "amazon";

/** De dónde llegó la persona (YouTube, Instagram, newsletter…), según el link con el que entró. */
function sourceInfo(): { utm: string; ref: string } {
  const attr = getAttribution();
  return { utm: attr?.utm ?? "", ref: attr?.ref ?? "" };
}

/**
 * Cuenta un clic en un botón que no es de pago (por ejemplo «Quiero mi guía» o el envío del formulario del newsletter).
 * Se puede llamar desde cualquier componente. Si algo falla, no pasa nada: el botón funciona igual.
 */
export function trackCta(cta: string) {
  try {
    void fetch("/api/cta-click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cta, ...sourceInfo() }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // nunca debe molestar al botón
  }
}

/** Qué método de pago es el botón que se tocó, según su texto o su dirección. null = no es un botón de compra. */
function methodOf(el: Element): Method | null {
  const link = el.closest("a");
  if (link) {
    const href = link.getAttribute("href") || "";
    if (/^https?:\/\/([a-z0-9-]+\.)*(amazon\.|amzn\.)/i.test(href)) return "amazon";
  }
  const button = el.closest("button");
  if (!button || (button as HTMLButtonElement).disabled) return null;
  const text = (button.textContent || "").replace(/\s+/g, " ").trim();
  if (/paypal/i.test(text)) return "paypal";
  if (/mercado\s*pago/i.test(text)) return "mercadopago";
  // En la ficha de un libro, el botón de Mercado Pago a veces solo dice «Comprar».
  if (/^comprar$/i.test(text) && window.location.pathname.startsWith("/tienda/")) return "mercadopago";
  return null;
}

/**
 * Cuenta los clics en los botones de compra (Mercado Pago, PayPal y Amazon) y en los botones marcados con
 * data-cta (por ejemplo «Quiero mi guía»), escuchando los clics de toda la página, sin tocar los botones.
 * Cada clic se guarda junto con la fuente de la visita (YouTube, Instagram, newsletter…).
 * No muestra nada. Si algo falla, no pasa nada: el botón funciona igual.
 */
export function BuyClickTracker() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      try {
        if (!(event.target instanceof Element)) return;

        const marked = event.target.closest("[data-cta]");
        const cta = marked?.getAttribute("data-cta");
        if (cta) trackCta(cta);

        const method = methodOf(event.target);
        if (!method) return;
        void fetch("/api/buy-click", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ method, path: window.location.pathname, ...sourceInfo() }),
          // Sigue enviándose aunque el botón lleve a otra página (Mercado Pago, PayPal o Amazon).
          keepalive: true,
        }).catch(() => undefined);
      } catch {
        // nunca debe molestar al botón
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
