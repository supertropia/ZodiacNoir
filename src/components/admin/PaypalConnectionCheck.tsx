"use client";

import { useState } from "react";

type Result = { status: "ok" | "keys" | "missing" | "error"; env: "live" | "sandbox" | "otro" };

// Botón de comprobación: le pregunta a PayPal real si las claves cargadas en Vercel son válidas.
// No cobra, no crea pagos y no mueve dinero.
export function PaypalConnectionCheck() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [failed, setFailed] = useState(false);

  const run = async () => {
    if (loading) return;
    setLoading(true);
    setResult(null);
    setFailed(false);
    try {
      const res = await fetch("/api/admin/pagos/paypal-check", { method: "POST" });
      if (!res.ok) throw new Error("fail");
      setResult((await res.json()) as Result);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const ok = result?.status === "ok";
  const envBad = result && result.env !== "live";

  return (
    <div className="mt-6 rounded-xl border border-gold/40 bg-gold/5 p-5">
      <h3 className="font-display text-lg text-gold-pale">Comprobar que PayPal real está bien conectado</h3>
      <p className="mt-2 font-body text-base leading-relaxed text-gold-pale/85">
        Este botón <strong>no cobra nada ni mueve dinero</strong>. Solo le pregunta a PayPal si las claves reales cargadas en
        Vercel son correctas. Puedes tocarlo las veces que quieras.
      </p>
      <button
        type="button"
        onClick={run}
        disabled={loading}
        className="focus-ring mt-4 min-h-[3rem] rounded-full bg-gold px-7 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
      >
        {loading ? "Comprobando…" : "Comprobar conexión con PayPal real"}
      </button>

      <div aria-live="polite" className="mt-4 space-y-3">
        {failed && (
          <p className="rounded-lg border border-wine-bright/50 p-4 font-ui text-sm text-wine-bright">
            No pudimos hacer la comprobación ahora. Espera un momento y vuelve a tocar el botón.
          </p>
        )}

        {result?.status === "ok" && (
          <p className="rounded-lg border border-green-400/50 p-4 font-ui text-sm leading-relaxed text-green-300">
            ✅ <strong>Conectado a PayPal real.</strong> PayPal aceptó las claves: están bien cargadas.
          </p>
        )}
        {result?.status === "keys" && (
          <p className="rounded-lg border border-wine-bright/50 p-4 font-ui text-sm leading-relaxed text-wine-bright">
            ❌ <strong>PayPal no aceptó las claves.</strong> Lo más probable es que PAYPAL_CLIENT_ID o PAYPAL_CLIENT_SECRET en
            Vercel no sean las de la pestaña <strong>Live</strong>. Vuelve a copiarlas desde PayPal (con el interruptor en Live),
            pégalas en Vercel y haz Redeploy. No abras PayPal al público hasta que aparezca el cartel verde.
          </p>
        )}
        {result?.status === "missing" && (
          <p className="rounded-lg border border-wine-bright/50 p-4 font-ui text-sm leading-relaxed text-wine-bright">
            ❌ <strong>Faltan las claves.</strong> No están cargadas PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET en Vercel.
          </p>
        )}
        {result?.status === "error" && (
          <p className="rounded-lg border border-gold/50 p-4 font-ui text-sm leading-relaxed text-gold-pale">
            ⚠️ PayPal no respondió bien en este momento. No significa que las claves estén mal. Prueba de nuevo en unos minutos.
          </p>
        )}
        {envBad && (
          <p className="rounded-lg border border-wine-bright/50 p-4 font-ui text-sm leading-relaxed text-wine-bright">
            ⚠️ <strong>PAYPAL_ENV no está en «live».</strong> Los pagos de tus clientas se harían en el PayPal de juguete y no
            te llegaría dinero. En Vercel, cambia PAYPAL_ENV a <code>live</code> y haz Redeploy.
          </p>
        )}
        {ok && result?.env === "live" && (
          <p className="font-ui text-xs text-gold-dim">
            Todo en orden: claves reales válidas y modo real activado. Cuando quieras, puedes mostrar PayPal al público.
          </p>
        )}
      </div>
    </div>
  );
}
