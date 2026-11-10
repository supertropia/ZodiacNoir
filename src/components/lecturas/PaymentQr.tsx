"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/**
 * Pago con código QR de Mercado Pago: para quien está en la computadora y prefiere pagar con el celular.
 * Muestra el código, el enlace para copiar y el botón para pagar en esta misma pantalla.
 */
export function PaymentQr({ url, orderId, testMode = false }: { url: string; orderId?: string; testMode?: boolean }) {
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const [paid, setPaid] = useState(false);

  // Mientras se muestra el código, consulta cada pocos segundos si el pago ya se acreditó (hasta 3 horas).
  useEffect(() => {
    if (!orderId || paid) return;
    let stopped = false;
    const startedAt = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - startedAt > 3 * 60 * 60 * 1000) {
        clearInterval(timer);
        return;
      }
      try {
        const res = await fetch(`/api/lecturas/estado?pedido=${encodeURIComponent(orderId)}`, { cache: "no-store" });
        const data = await res.json();
        if (!stopped && data?.paid) {
          setPaid(true);
          clearInterval(timer);
        }
      } catch {
        // Sin conexión un momento: se vuelve a intentar en el próximo ciclo.
      }
    }, 4000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [orderId, paid]);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, { width: 320, margin: 2 })
      .then((dataUrl) => {
        if (!cancelled) setQr(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQr("");
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copia el enlace con Ctrl+C:", url);
    }
  };

  if (paid) {
    return (
      <div className="rounded-2xl border border-gold bg-gold/10 p-6 text-center" role="status" aria-live="polite">
        <p className="font-display text-2xl text-gold-pale">¡Pago recibido! Gracias por confiar en Zodiac Noir</p>
        <p className="mt-3 font-body text-lg leading-relaxed text-gold-pale/90">
          Vamos a trabajar tu lectura con mucho cuidado. Revisa tu correo: ahí te contamos cómo seguimos y cuándo la recibes.
        </p>
        <p className="mt-2 font-ui text-xs text-gold-dim">Si no lo ves en unos minutos, mira la carpeta de spam o correo no deseado.</p>
        <a
          href={`/lecturas/gracias?pedido=${encodeURIComponent(orderId ?? "")}`}
          className="focus-ring mt-5 inline-block rounded-full bg-gold px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
        >
          Ver el estado de mi pedido
        </a>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-gold bg-gold/10 p-5" role="status">
      <p className="font-display text-xl text-gold-pale">Paga con tu celular</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 font-ui text-sm leading-relaxed text-gold-pale/90">
        <li>Abre la cámara de tu celular o la app de Mercado Pago.</li>
        <li>Apunta al código de abajo y toca el aviso que aparece.</li>
        <li>Completa el pago. ¡Listo! Te enviaremos la confirmación por correo.</li>
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-5">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="Código QR para pagar con Mercado Pago" width={200} height={200} className="rounded-lg bg-white p-1" />
        ) : (
          <div className="h-[200px] w-[200px] rounded-lg border border-gold/30" aria-hidden="true" />
        )}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
          <p className="font-ui text-xs text-gold-dim">¿No puedes escanear? Copia el enlace y ábrelo en tu celular, o paga aquí mismo.</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copy}
              className="focus-ring rounded-full bg-gold px-5 py-2 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
            >
              {copied ? "¡Copiado!" : "Copiar enlace"}
            </button>
            <a
              href={url}
              className="focus-ring rounded-full border border-gold/50 px-5 py-2 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:bg-gold/10"
            >
              Pagar aquí en vez del QR
            </a>
          </div>
          <p className="font-ui text-xs text-gold-dim">El código sirve durante 3 horas. Después, vuelve a empezar.</p>
          {testMode && (
            <p className="font-ui text-xs text-gold-bright">
              Prueba: si pagas con la misma cuenta de Mercado Pago que cobra, puede ser rechazado. Usa otra cuenta o una tarjeta.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
