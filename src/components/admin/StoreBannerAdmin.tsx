"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BANNER_LIMITS, type StoreBannerContent } from "@/lib/store-banner-shared";

const inputClass =
  "w-full rounded-lg border border-gold/25 bg-transparent px-4 py-2.5 font-ui text-sm text-gold-pale placeholder:text-gold-dim/60 focus:border-gold focus:outline-none";
const labelClass = "mb-1.5 block font-ui text-xs uppercase tracking-wide text-gold-dim";
const hintClass = "mt-1.5 font-ui text-xs text-gold-dim";
const uploadBtnClass =
  "focus-ring shrink-0 cursor-pointer rounded-lg border border-gold/40 px-3 py-2.5 font-ui text-xs uppercase tracking-wide text-gold hover:bg-gold/10";

/**
 * Banner de la parte de arriba de la tienda: se sube la imagen, se muestra u oculta con un botón
 * y se puede cambiar cuando quieras (por ejemplo, un banner distinto para cada campaña).
 */
export function StoreBannerAdmin({ enabled, initial }: { enabled: boolean; initial: StoreBannerContent }) {
  const router = useRouter();
  const [values, setValues] = useState<StoreBannerContent>(initial);
  const [saved, setSaved] = useState<StoreBannerContent>(initial);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [uploading, setUploading] = useState<"" | "imageUrl" | "mobileImageUrl">("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const set = <K extends keyof StoreBannerContent>(key: K, value: StoreBannerContent[K]) => {
    setNotice("");
    setValues((v) => ({ ...v, [key]: value }));
  };

  const onUpload = (key: "imageUrl" | "mobileImageUrl") => async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(key);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo subir la imagen.");
      set(key, data.url as string);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la imagen.");
    } finally {
      setUploading("");
    }
  };

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/store-banner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo guardar.");
      setSaved(values);
      setNotice(enabled ? "Guardado. El cambio ya se ve en la tienda." : "Guardado.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const onToggle = async () => {
    if (toggling) return;
    setToggling(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/store-banner", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !enabled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo guardar el cambio.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
    } finally {
      setToggling(false);
    }
  };

  const busy = saving || uploading !== "";

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-gold/25 bg-noir-surface/40 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-ui text-xs uppercase tracking-wide text-gold-dim">Estado del banner</p>
            <p className="mt-1 flex items-center gap-2 font-display text-xl text-gold-pale">
              <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 rounded-full ${enabled ? "bg-green-500" : "bg-gold-dim/60"}`} />
              {enabled ? "Visible en la tienda" : "Oculto"}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggle}
            disabled={toggling || dirty}
            className={`focus-ring shrink-0 rounded-full px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide transition disabled:opacity-50 ${
              enabled ? "border border-gold/50 text-gold hover:bg-gold/10" : "bg-gold text-noir-bg hover:bg-gold-bright"
            }`}
          >
            {toggling ? "Guardando…" : enabled ? "Ocultar el banner" : "Mostrar en la tienda"}
          </button>
        </div>
        {dirty && (
          <p className="mt-3 font-ui text-xs text-gold-pale">
            Tienes cambios sin guardar. Guárdalos abajo para poder {enabled ? "ocultar" : "mostrar"} el banner.
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-wine/50 bg-wine/10 px-4 py-3 font-ui text-sm text-wine-bright">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg border border-green-800/50 bg-green-900/20 px-4 py-3 font-ui text-sm text-green-300">
          {notice}
        </div>
      )}

      <form onSubmit={onSave} className="space-y-5">
        <div className="space-y-4 rounded-xl border border-gold/15 p-5">
          <div>
            <label className={labelClass} htmlFor="banner-image">Imagen del banner</label>
            <div className="flex items-center gap-3">
              <input id="banner-image" className={inputClass} value={values.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} placeholder="URL de la imagen" />
              <label className={uploadBtnClass}>
                {uploading === "imageUrl" ? "Subiendo…" : values.imageUrl ? "Cambiar" : "Subir"}
                <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={onUpload("imageUrl")} />
              </label>
            </div>
            <p className={hintClass}>
              Tamaño recomendado: <b>1600 × 500 píxeles</b> (horizontal). Se muestra completa, sin recortes. Hasta 5 MB.
            </p>
          </div>
          <div>
            <label className={labelClass} htmlFor="banner-mobile">Imagen para celular (opcional)</label>
            <div className="flex items-center gap-3">
              <input id="banner-mobile" className={inputClass} value={values.mobileImageUrl} onChange={(e) => set("mobileImageUrl", e.target.value)} placeholder="URL de la imagen para celular" />
              <label className={uploadBtnClass}>
                {uploading === "mobileImageUrl" ? "Subiendo…" : values.mobileImageUrl ? "Cambiar" : "Subir"}
                <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={onUpload("mobileImageUrl")} />
              </label>
            </div>
            <p className={hintClass}>
              Recomendado: <b>800 × 600 píxeles</b>. Se usa en pantallas chicas para que el texto del banner se lea bien. Si la dejas
              vacía, en el celular se usa la imagen principal.
            </p>
          </div>
          <div>
            <label className={labelClass} htmlFor="banner-alt">Descripción de la imagen</label>
            <input id="banner-alt" maxLength={BANNER_LIMITS.alt} className={inputClass} value={values.alt} onChange={(e) => set("alt", e.target.value)} placeholder="Ej.: Black Friday: 30 % de descuento en todos los PDF" />
            <p className={hintClass}>La leen los lectores de pantalla y Google. Escribe lo que dice el banner.</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="banner-link">Enlace al tocar el banner (opcional)</label>
            <input id="banner-link" maxLength={BANNER_LIMITS.link} className={inputClass} value={values.linkUrl} onChange={(e) => set("linkUrl", e.target.value)} placeholder="/tienda/categoria/imprimibles" />
            <p className={hintClass}>Puede ser una ruta del sitio (que empiece con /) o una dirección completa (https://…). Vacío = el banner no es un enlace.</p>
          </div>
          {(values.imageUrl || values.mobileImageUrl) && (
            <button
              type="button"
              onClick={() => {
                set("imageUrl", "");
                set("mobileImageUrl", "");
              }}
              className="font-ui text-xs uppercase tracking-wide text-wine-bright hover:underline"
            >
              Quitar las imágenes
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
          >
            {saving ? "Guardando…" : uploading ? "Subiendo la imagen…" : "Guardar banner"}
          </button>
          {dirty && !busy && <span className="font-ui text-xs text-gold-pale">Hay cambios sin guardar.</span>}
        </div>
      </form>

      {values.imageUrl && (
        <section aria-label="Vista previa">
          <p className="mb-3 font-ui text-xs uppercase tracking-wide text-gold-dim">Así se ve en la tienda (computadora)</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={values.imageUrl} alt={values.alt || "Vista previa del banner"} className="block h-auto w-full overflow-hidden rounded-2xl border border-gold/30" />
          {values.mobileImageUrl && (
            <>
              <p className="mb-3 mt-5 font-ui text-xs uppercase tracking-wide text-gold-dim">Así se ve en el celular</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={values.mobileImageUrl} alt={values.alt || "Vista previa del banner en celular"} className="block h-auto w-full max-w-sm overflow-hidden rounded-2xl border border-gold/30" />
            </>
          )}
        </section>
      )}
    </div>
  );
}
