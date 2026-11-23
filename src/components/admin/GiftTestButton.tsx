"use client";

import { useState } from "react";

/** Aviso de configuración y botón «Enviarme una prueba»: te manda el correo del regalo a ti para comprobar que todo funciona. */
export function GiftTestButton({
  giftId,
  email,
  resendOk,
  blobOk,
}: {
  giftId: string;
  email: string;
  resendOk: boolean;
  blobOk: boolean;
}) {
  const [state, setState] = useState<"idle" | "sending">("idle");
  const [result, setResult] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const send = async () => {
    if (state === "sending") return;
    setState("sending");
    setResult(null);
    try {
      const res = await fetch(`/api/admin/gifts/${giftId}/test`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo enviar la prueba.");
      setResult({ kind: "ok", text: `Listo: te enviamos la prueba a ${data.to}. Revisa tu bandeja (y la carpeta de spam) y abre el PDF desde el botón del correo.` });
    } catch (err) {
      setResult({ kind: "error", text: err instanceof Error ? err.message : "No se pudo enviar la prueba." });
    } finally {
      setState("idle");
    }
  };

  const Item = ({ ok, okText, badText }: { ok: boolean; okText: string; badText: string }) => (
    <li className={ok ? "text-gold-pale" : "text-wine-bright"}>
      <span className="font-medium">{ok ? "Listo" : "Falta"}:</span> {ok ? okText : badText}
    </li>
  );

  return (
    <section aria-labelledby="prueba" className="mb-10 rounded-2xl border-2 border-gold/40 bg-noir-surface2/40 p-5 sm:p-6">
      <h2 id="prueba" className="font-display text-2xl text-gold-pale">Probar que funciona</h2>
      <ul className="mt-3 space-y-1 font-ui text-sm">
        <Item ok={resendOk} okText="el envío de correos está configurado." badText="no está la clave de envío de correos (RESEND_API_KEY) en Vercel." />
        <Item ok={blobOk} okText="la subida de archivos está configurada." badText="no está la conexión de archivos (BLOB_READ_WRITE_TOKEN) en Vercel: sin ella no se puede subir el PDF." />
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={send}
          disabled={state === "sending" || !resendOk}
          className="focus-ring rounded-full border border-gold/60 px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-gold-pale transition hover:bg-gold/10 disabled:opacity-50"
        >
          {state === "sending" ? "Enviando…" : "Enviarme una prueba"}
        </button>
        <p className="font-ui text-xs text-gold-dim">Se envía a {email}. No cuenta como pedido ni te suma a ninguna lista.</p>
      </div>
      {result && (
        <p role={result.kind === "error" ? "alert" : "status"} className={`mt-3 font-ui text-sm ${result.kind === "error" ? "text-wine-bright" : "text-gold-pale"}`}>
          {result.text}
        </p>
      )}
    </section>
  );
}
