"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { FormSection } from "@/components/admin/FormSection";

export type GiftFormValues = {
  title: string;
  subtitle: string;
  description: string;
  slug: string;
  imageUrl: string;
  fileUrl: string;
  buttonText: string;
  published: boolean;
};

const EMPTY: GiftFormValues = {
  title: "",
  subtitle: "",
  description: "",
  slug: "",
  imageUrl: "",
  fileUrl: "",
  buttonText: "Quiero mi regalo",
  published: true,
};

const PDF_MAX_BYTES = 30 * 1024 * 1024;
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Crear o editar un regalo gratis (la página /regalo/<dirección> donde se captan correos). */
export function GiftForm({ giftId, initial }: { giftId?: string; initial?: GiftFormValues }) {
  const router = useRouter();
  const [values, setValues] = useState<GiftFormValues>(initial ?? EMPTY);
  const [busy, setBusy] = useState<"pdf" | "image" | "save" | "delete" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const set = <K extends keyof GiftFormValues>(key: K, value: GiftFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  const onPdf = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setNotice("");
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("El archivo tiene que ser un PDF.");
      return;
    }
    if (file.size > PDF_MAX_BYTES) {
      setError("Ese PDF pesa más de 30 MB. Comprímelo un poco para que se descargue rápido.");
      return;
    }
    setBusy("pdf");
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const blob = await upload(`zodiac-noir/regalo-${Date.now()}-${safeName}`, file, {
        access: "public",
        handleUploadUrl: "/api/admin/upload-pdf",
        contentType: "application/pdf",
      });
      set("fileUrl", blob.url);
      setNotice("PDF subido. Recuerda guardar el regalo.");
    } catch (err) {
      console.error("Error subiendo el PDF del regalo:", err);
      setError("No se pudo subir el PDF. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setBusy(null);
    }
  };

  const onImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setNotice("");
    if (!file.type.startsWith("image/")) {
      setError("El archivo tiene que ser una imagen.");
      return;
    }
    if (file.size > IMAGE_MAX_BYTES) {
      setError("La imagen pesa más de 5 MB. Achícala un poco.");
      return;
    }
    setBusy("image");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo subir la imagen.");
      set("imageUrl", data.url as string);
      setNotice("Imagen subida. Recuerda guardar el regalo.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la imagen.");
    } finally {
      setBusy(null);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");
    setBusy("save");
    try {
      const res = await fetch(giftId ? `/api/admin/gifts/${giftId}` : "/api/admin/gifts", {
        method: giftId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo guardar el regalo.");
      if (giftId) {
        setNotice("Cambios guardados.");
        router.refresh();
      } else {
        router.push(`/admin/regalos/${data.gift.id}`);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el regalo.");
    } finally {
      setBusy(null);
    }
  };

  const onDelete = async () => {
    if (!giftId || busy) return;
    if (!window.confirm("¿Borrar este regalo? Se borra también la lista de personas que lo pidieron (siguen en tu newsletter). Esto no se puede deshacer.")) return;
    setBusy("delete");
    try {
      const res = await fetch(`/api/admin/gifts/${giftId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("No se pudo borrar el regalo.");
      router.push("/admin/regalos");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo borrar el regalo.");
      setBusy(null);
    }
  };

  const labelClass = "block font-ui text-sm font-medium text-gold-pale";
  const inputClass =
    "mt-1 w-full rounded-lg border border-gold/25 bg-noir-bg px-3 py-2 font-ui text-sm text-gold-pale focus:border-gold focus:outline-none";
  const btnClass =
    "focus-ring cursor-pointer whitespace-nowrap rounded-full border border-gold/40 px-4 py-2 font-ui text-sm text-gold transition hover:bg-gold/10";

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      <FormSection id="textos" eyebrow="La página" title="Qué verá la persona" help="Es lo que aparece en la página del regalo, que compartes en tus redes.">
        <div className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="g-title">Título del regalo</label>
            <input id="g-title" className={inputClass} value={values.title} maxLength={140} onChange={(e) => set("title", e.target.value)} placeholder="Guía de la Luna llena en Géminis" required />
          </div>
          <div>
            <label className={labelClass} htmlFor="g-sub">Frase corta debajo del título (opcional)</label>
            <input id="g-sub" className={inputClass} value={values.subtitle} maxLength={240} onChange={(e) => set("subtitle", e.target.value)} placeholder="Cómo vivirla, qué soltar y un ritual para acompañarla" />
          </div>
          <div>
            <label className={labelClass} htmlFor="g-desc">Texto de la página (opcional)</label>
            <textarea id="g-desc" className={`${inputClass} min-h-[9rem]`} value={values.description} maxLength={4000} onChange={(e) => set("description", e.target.value)} placeholder={"Cuenta qué incluye el regalo y por qué vale la pena.\n\nSepara los párrafos con una línea en blanco."} />
          </div>
          <div>
            <label className={labelClass} htmlFor="g-btn">Texto del botón</label>
            <input id="g-btn" className={inputClass} value={values.buttonText} maxLength={40} onChange={(e) => set("buttonText", e.target.value)} />
          </div>
        </div>
      </FormSection>

      <FormSection id="archivos" eyebrow="Archivos" title="PDF y portada" help="El PDF no se muestra en la página: se envía por correo a quien lo pide. La portada es opcional y se ve también al compartir el enlace en redes.">
        <div className="space-y-5">
          <div>
            <p className={labelClass}>PDF del regalo (obligatorio)</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <input className={`${inputClass} mt-0 min-w-[14rem] flex-1`} value={values.fileUrl} onChange={(e) => set("fileUrl", e.target.value)} aria-label="Dirección del PDF del regalo" placeholder="Se completa al subir el PDF" />
              <label className={btnClass}>
                {busy === "pdf" ? "Subiendo…" : "Subir PDF"}
                <input type="file" accept="application/pdf" className="hidden" onChange={onPdf} disabled={busy !== null} />
              </label>
              {values.fileUrl && (
                <a href={values.fileUrl} target="_blank" rel="noopener noreferrer" className={btnClass}>Ver PDF</a>
              )}
            </div>
          </div>
          <div>
            <p className={labelClass}>Imagen de portada (opcional)</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <input className={`${inputClass} mt-0 min-w-[14rem] flex-1`} value={values.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} aria-label="Dirección de la imagen de portada" placeholder="Se completa al subir la imagen" />
              <label className={btnClass}>
                {busy === "image" ? "Subiendo…" : "Subir imagen"}
                <input type="file" accept="image/*" className="hidden" onChange={onImage} disabled={busy !== null} />
              </label>
              {values.imageUrl && (
                <button type="button" onClick={() => set("imageUrl", "")} className={btnClass}>Quitar</button>
              )}
            </div>
            {values.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={values.imageUrl} alt="Portada del regalo" className="mt-3 max-h-48 rounded-xl border border-gold/20" />
            )}
          </div>
        </div>
      </FormSection>

      <FormSection id="publicar" eyebrow="Publicación" title="Dirección y estado" help="La dirección se escribe sola a partir del título; puedes cambiarla antes de compartir el enlace, pero después ya no conviene.">
        <div className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="g-slug">Dirección (parte final del enlace)</label>
            <input id="g-slug" className={inputClass} value={values.slug} maxLength={80} onChange={(e) => set("slug", e.target.value)} placeholder="se completa sola, por ejemplo luna-llena-geminis" />
            <p className="mt-1 font-ui text-xs text-gold-dim">zodiacnoirweb.com/regalo/{values.slug || "…"}</p>
          </div>
          <label className="flex items-center gap-3 font-ui text-sm text-gold-pale">
            <input type="checkbox" checked={values.published} onChange={(e) => set("published", e.target.checked)} className="h-4 w-4 accent-[#E8D5A0]" />
            Publicado (si lo desmarcas, la página solo la ves tú, como vista previa)
          </label>
        </div>
      </FormSection>

      {error && (
        <div role="alert" className="rounded-lg border border-wine/50 bg-wine/10 px-4 py-3 font-ui text-sm text-wine-bright">{error}</div>
      )}
      {notice && !error && (
        <div role="status" className="rounded-lg border border-gold/40 bg-gold/10 px-4 py-3 font-ui text-sm text-gold-pale">{notice}</div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy !== null} className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60">
          {busy === "save" ? "Guardando…" : giftId ? "Guardar cambios" : "Crear regalo"}
        </button>
        {giftId && (
          <button type="button" onClick={onDelete} disabled={busy !== null} className="focus-ring rounded-full border border-wine/50 px-5 py-2.5 font-ui text-sm text-wine-bright transition hover:bg-wine/10 disabled:opacity-60">
            {busy === "delete" ? "Borrando…" : "Borrar regalo"}
          </button>
        )}
      </div>
    </form>
  );
}
