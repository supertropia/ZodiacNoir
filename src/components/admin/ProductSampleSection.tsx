"use client";

import { useState, type ChangeEvent } from "react";
import { upload } from "@vercel/blob/client";
import { FormSection } from "@/components/admin/FormSection";

const MAX_BYTES = 30 * 1024 * 1024;

/**
 * «Muestra gratis» de un producto: el PDF que se envía por correo a quien lo pide en la ficha.
 * Se puede subir un PDF ya armado o generarlo recortando páginas del PDF completo del producto.
 */
export function ProductSampleSection({
  productId,
  hasFullPdf,
  value,
  onChange,
}: {
  /** Id del producto si ya está guardado (hace falta para armar la muestra desde el PDF completo). */
  productId: string | null;
  hasFullPdf: boolean;
  value: string;
  onChange: (url: string) => void;
}) {
  const [busy, setBusy] = useState<"upload" | "generate" | null>(null);
  const [pages, setPages] = useState("1-8");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMessage(null);
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setMessage({ kind: "error", text: "El archivo tiene que ser un PDF." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setMessage({ kind: "error", text: "Ese PDF pesa más de 30 MB. Una muestra conviene que sea liviana." });
      return;
    }
    setBusy("upload");
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const blob = await upload(`zodiac-noir/muestra-${Date.now()}-${safeName}`, file, {
        access: "public",
        handleUploadUrl: "/api/admin/upload-pdf",
        contentType: "application/pdf",
      });
      onChange(blob.url);
      setMessage({ kind: "ok", text: "PDF de muestra subido. Recuerda guardar el producto." });
    } catch (err) {
      console.error("Error subiendo la muestra:", err);
      setMessage({ kind: "error", text: "No se pudo subir la muestra. Revisa tu conexión e inténtalo de nuevo." });
    } finally {
      setBusy(null);
    }
  };

  const generate = async () => {
    if (!productId) return;
    setMessage(null);
    setBusy("generate");
    try {
      const res = await fetch(`/api/admin/products/${productId}/sample`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pages }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo armar la muestra.");
      onChange(data.url);
      setMessage({ kind: "ok", text: `Listo: se armó la muestra con ${data.pages} de ${data.total} páginas y ya quedó asignada al producto.` });
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "No se pudo armar la muestra." });
    } finally {
      setBusy(null);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-gold/25 bg-noir-bg px-3 py-2 font-ui text-sm text-gold-pale focus:border-gold focus:outline-none";
  const btnClass =
    "focus-ring cursor-pointer whitespace-nowrap rounded-full border border-gold/40 px-4 py-2 font-ui text-sm text-gold transition hover:bg-gold/10";

  return (
    <FormSection
      id="muestra"
      eyebrow="Para captar correos"
      title="Muestra gratis (PDF)"
      help="Si cargas una muestra, la ficha del producto muestra el botón «Quiero ver una muestra gratis». Quien lo pide recibe este PDF por correo y queda en tu lista del newsletter. Sin muestra, el botón no aparece."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            className={`${inputClass} min-w-[14rem] flex-1`}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label="Dirección del PDF de muestra"
            placeholder="Se completa al subir o generar la muestra"
          />
          <label className={btnClass}>
            {busy === "upload" ? "Subiendo…" : "Subir PDF de muestra"}
            <input type="file" accept="application/pdf" className="hidden" onChange={onFile} disabled={busy !== null} />
          </label>
          {value && (
            <>
              <a href={value} target="_blank" rel="noopener noreferrer" className={btnClass}>
                Ver muestra
              </a>
              <button type="button" onClick={() => onChange("")} className={btnClass}>
                Quitar
              </button>
            </>
          )}
        </div>

        <div className="rounded-xl border border-gold/20 bg-noir-bg/50 p-4">
          <p className="font-ui text-sm font-medium text-gold-pale">Armar la muestra desde el PDF completo</p>
          <p className="mt-1 font-ui text-xs text-gold-dim">
            Elige qué páginas regalar (por ejemplo 1-8, o 1-5, 12) y el sistema recorta el PDF completo de este producto y arma la muestra solo.
          </p>
          {!productId ? (
            <p className="mt-3 font-ui text-xs text-gold-pale">Primero guarda el producto con su PDF completo; después podrás armar la muestra aquí.</p>
          ) : !hasFullPdf ? (
            <p className="mt-3 font-ui text-xs text-gold-pale">Este producto todavía no tiene el PDF completo guardado. Súbelo, guarda el producto y vuelve aquí.</p>
          ) : (
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="block font-ui text-xs text-gold-dim">
                Páginas a regalar
                <input className={`${inputClass} mt-1 w-40`} value={pages} onChange={(e) => setPages(e.target.value)} placeholder="1-8" />
              </label>
              <button type="button" onClick={generate} disabled={busy !== null || !pages.trim()} className={`${btnClass} disabled:opacity-50`}>
                {busy === "generate" ? "Armando…" : "Armar muestra"}
              </button>
            </div>
          )}
        </div>

        {message && (
          <p
            role="status"
            className={`rounded-xl border px-4 py-3 font-ui text-sm ${
              message.kind === "ok" ? "border-green-800/50 bg-green-900/20 text-green-300" : "border-wine/50 bg-wine/10 text-wine-bright"
            }`}
          >
            {message.text}
          </p>
        )}
      </div>
    </FormSection>
  );
}

