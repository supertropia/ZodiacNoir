"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";

const MAX_BYTES = 100 * 1024 * 1024; // 100 MB, igual que el límite de la ruta de subida

// Panel: sube, reemplaza o quita el PDF de condiciones del servicio de lecturas.
// El PDF va directo a Vercel Blob desde el navegador; después se guarda su dirección y la versión sube sola.
export function ReadingTermsManager({
  terms,
}: {
  terms: { url: string; name: string; version: number; updatedLabel: string } | null;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || busy) return;
    setError("");
    setDone("");
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("El archivo debe ser un PDF.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Ese PDF pesa más de 100 MB. Comprímelo antes de subirlo.");
      return;
    }
    setBusy(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const blob = await upload(`zodiac-noir/condiciones-lecturas-${Date.now()}-${safeName}`, file, {
        access: "public",
        handleUploadUrl: "/api/admin/upload-pdf",
        multipart: true,
        contentType: "application/pdf",
      });
      const res = await fetch("/api/admin/lecturas/condiciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: blob.url, name: file.name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo guardar el PDF.");
      setDone(`Listo: las condiciones quedaron en la versión ${data?.terms?.version ?? ""}.`);
      router.refresh();
    } catch (err) {
      console.error("Error subiendo las condiciones:", err);
      const detail = err instanceof Error && err.message.includes("No autorizado") ? " Vuelve a ingresar al panel." : "";
      setError(`No se pudo subir el PDF. Revisa tu conexión e inténtalo de nuevo.${detail}`);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    setDone("");
    try {
      const res = await fetch("/api/admin/lecturas/condiciones", { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo quitar el PDF.");
      setConfirmRemove(false);
      setDone("Condiciones quitadas. La casilla ya no aparece en el formulario de compra.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo quitar el PDF.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h3 className="font-display text-lg text-gold-pale">Condiciones del servicio (PDF)</h3>
      <p className="mt-1 max-w-2xl font-ui text-sm leading-relaxed text-gold-pale/80">
        Es el documento sobre entrega, plazos y reembolsos. Mientras haya un PDF publicado, quien compre una lectura debe marcar
        una casilla para aceptarlo, y el mismo archivo se ve en{" "}
        <a href="/lecturas/condiciones" target="_blank" className="text-gold underline">
          /lecturas/condiciones
        </a>
        . Si no hay ninguno, la casilla no aparece y la compra funciona como siempre.
      </p>

      <div className="mt-4 rounded-xl border border-gold/20 bg-noir-bg/40 p-4">
        {terms ? (
          <div className="space-y-1 font-ui text-sm text-gold-pale/90">
            <p>
              <span className="text-gold-dim">Archivo:</span> {terms.name || "condiciones-lecturas.pdf"}
            </p>
            <p>
              <span className="text-gold-dim">Versión:</span> {terms.version} · <span className="text-gold-dim">Actualizado:</span>{" "}
              {terms.updatedLabel}
            </p>
            <p>
              <a href={terms.url} target="_blank" rel="noopener noreferrer" className="text-gold underline">
                Ver el PDF publicado
              </a>
            </p>
          </div>
        ) : (
          <p className="font-ui text-sm text-gold-dim">Todavía no subiste ningún PDF de condiciones.</p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input ref={inputRef} type="file" accept="application/pdf,.pdf" onChange={onFile} className="hidden" />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-50"
          >
            {busy ? "Subiendo…" : terms ? "Reemplazar PDF" : "Subir PDF"}
          </button>
          {terms && !confirmRemove && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmRemove(true)}
              className="focus-ring rounded-full border border-gold/50 px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-gold transition hover:bg-gold/10 disabled:opacity-50"
            >
              Quitar
            </button>
          )}
          {terms && confirmRemove && (
            <span className="flex flex-wrap items-center gap-2 font-ui text-xs text-gold-pale">
              ¿Quitar las condiciones?
              <button
                type="button"
                disabled={busy}
                onClick={remove}
                className="focus-ring rounded-full border border-wine-bright/60 px-4 py-2 uppercase tracking-wide text-wine-bright disabled:opacity-50"
              >
                Sí, quitar
              </button>
              <button
                type="button"
                onClick={() => setConfirmRemove(false)}
                className="focus-ring rounded-full border border-gold/40 px-4 py-2 uppercase tracking-wide text-gold"
              >
                Cancelar
              </button>
            </span>
          )}
        </div>

        <p className="mt-3 font-ui text-xs text-gold-dim">
          Cada vez que subes un PDF nuevo, el número de versión sube solo. Cada pedido guarda con qué versión se compró.
        </p>
        {error && (
          <p role="alert" className="mt-3 font-ui text-sm text-wine-bright">
            {error}
          </p>
        )}
        {done && (
          <p role="status" className="mt-3 font-ui text-sm text-gold-bright">
            {done}
          </p>
        )}
      </div>
    </div>
  );
}
