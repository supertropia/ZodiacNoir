"use client";

import { useState } from "react";
import { upload } from "@vercel/blob/client";

type Row = { slug: string; name: string; glyph: string; url: string | null };

const MAX_BYTES = 20 * 1024 * 1024; // 20 MB: un adelanto es un PDF corto

/** Una fila por signo: subir, reemplazar o quitar el PDF de adelanto de la Guía Astrológica 2027. */
export function GuiaMuestraManager({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState<Row[]>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const setUrl = (slug: string, url: string | null) =>
    setRows((list) => list.map((r) => (r.slug === slug ? { ...r, url } : r)));

  const onFile = async (row: Row, file: File | undefined) => {
    if (!file) return;
    setMessage(null);
    if (file.type !== "application/pdf") {
      setMessage({ kind: "error", text: "El archivo tiene que ser un PDF." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setMessage({ kind: "error", text: "Ese PDF pesa más de 20 MB. Para un adelanto conviene un archivo más liviano." });
      return;
    }
    setBusy(row.slug);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const blob = await upload(`zodiac-noir/adelanto-${row.slug}-${Date.now()}-${safeName}`, file, {
        access: "public",
        handleUploadUrl: "/api/admin/upload-pdf",
        contentType: "application/pdf",
      });
      const res = await fetch("/api/admin/guia-muestra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: row.slug, url: blob.url }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
      setUrl(row.slug, blob.url);
      setMessage({ kind: "ok", text: `Listo: el adelanto de ${row.name} quedó guardado.` });
    } catch (err) {
      console.error("Error subiendo el adelanto:", err);
      setMessage({
        kind: "error",
        text: `No se pudo subir el adelanto de ${row.name}. Revisa tu conexión e inténtalo de nuevo.`,
      });
    } finally {
      setBusy(null);
    }
  };

  const onRemove = async (row: Row) => {
    setMessage(null);
    setBusy(row.slug);
    try {
      const res = await fetch("/api/admin/guia-muestra", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: row.slug }),
      });
      if (!res.ok) throw new Error("fallo");
      setUrl(row.slug, null);
      setMessage({ kind: "ok", text: `Se quitó el adelanto de ${row.name}. Ya no se ofrece en el sitio.` });
    } catch {
      setMessage({ kind: "error", text: `No se pudo quitar el adelanto de ${row.name}.` });
    } finally {
      setBusy(null);
    }
  };

  const loaded = rows.filter((r) => r.url).length;

  return (
    <div>
      <p className="font-ui text-sm text-gold-pale/80">
        Cargados: <span className="text-gold">{loaded}</span> de {rows.length}.{" "}
        {loaded === 0
          ? "Mientras no haya ninguno, la portada muestra el newsletter normal y no ofrece ningún regalo."
          : "El formulario de la portada ofrece solo los signos que tienen archivo."}
      </p>

      {message && (
        <p
          role="status"
          className={`mt-4 rounded-xl border px-4 py-3 font-ui text-sm ${
            message.kind === "ok"
              ? "border-green-800/50 bg-green-900/20 text-green-300"
              : "border-wine/50 bg-wine/10 text-wine-bright"
          }`}
        >
          {message.text}
        </p>
      )}

      <div className="mt-6 grid gap-3">
        {rows.map((row) => (
          <div
            key={row.slug}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gold/15 bg-noir-surface/40 p-4"
          >
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="w-8 text-center font-display text-2xl text-gold">
                {row.glyph}
              </span>
              <div>
                <p className="font-display text-lg text-gold-pale">{row.name}</p>
                <p className="font-ui text-xs text-gold-dim">
                  {row.url ? (
                    <>
                      Cargado ·{" "}
                      <a href={row.url} target="_blank" rel="noopener noreferrer" className="text-gold hover:text-gold-bright">
                        ver PDF
                      </a>
                    </>
                  ) : (
                    "Sin archivo todavía"
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label
                className={`focus-ring cursor-pointer rounded-full border border-gold/40 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10 ${
                  busy ? "pointer-events-none opacity-60" : ""
                }`}
              >
                {busy === row.slug ? "Subiendo…" : row.url ? "Reemplazar PDF" : "Subir PDF"}
                <input
                  type="file"
                  accept="application/pdf"
                  className="sr-only"
                  disabled={Boolean(busy)}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    void onFile(row, file);
                  }}
                />
              </label>
              {row.url && (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => void onRemove(row)}
                  className="focus-ring rounded-full border border-wine/50 px-4 py-2 font-ui text-xs uppercase tracking-wide text-wine-bright transition hover:bg-wine/10 disabled:opacity-60"
                >
                  Quitar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
