"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent } from "react";

export type TopicOption = { id: string; title: string; featured: boolean };

const inputClass =
  "focus-ring w-full rounded-xl border border-gold/40 bg-noir-bg px-4 py-3 font-body text-lg text-gold-pale placeholder:text-gold-dim/70 focus:border-gold";
const MAX_SIDE = 1600;

/** Achica la imagen en el dispositivo antes de subirla: ahorra espacio y sube rápido incluso con mala señal. */
async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("No pudimos leer esa imagen. Prueba con otra (JPG, PNG o WebP).");
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No pudimos preparar la imagen.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  if (!blob) throw new Error("No pudimos preparar la imagen.");
  return blob;
}

/** Formulario para compartir una publicación: título, texto y, si quieres, una imagen. */
export function CommunityComposer({ topics }: { topics: TopicOption[] }) {
  const router = useRouter();
  const featured = topics.find((t) => t.featured);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [topicId, setTopicId] = useState(featured?.id ?? "");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      if (!file.type.startsWith("image/")) throw new Error("El archivo debe ser una imagen.");
      const blob = await compressImage(file);
      const form = new FormData();
      form.append("file", new File([blob], "imagen.jpg", { type: "image/jpeg" }));
      const res = await fetch("/api/community/upload", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo subir la imagen.");
      setImageUrl(data.url as string);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la imagen.");
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body: text, topicId: topicId || null, imageUrl: imageUrl || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo publicar.");
      setTitle("");
      setText("");
      setImageUrl("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo publicar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-3xl border-2 border-gold/40 bg-noir-surface/50 p-5 sm:p-7">
      <h2 className="font-display text-xl text-gold-pale">Comparte tu experiencia</h2>

      {topics.length > 0 && (
        <div>
          <label htmlFor="cm-topic" className="mb-1 block font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale">
            Tema
          </label>
          <select id="cm-topic" className={inputClass} value={topicId} onChange={(e) => setTopicId(e.target.value)}>
            <option value="" className="bg-day-surface text-day-ink">
              Libre (sin tema)
            </option>
            {topics.map((t) => (
              <option key={t.id} value={t.id} className="bg-day-surface text-day-ink">
                {t.featured ? "★ Tema del mes: " : ""}
                {t.title}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="cm-title" className="mb-1 block font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale">
          Título
        </label>
        <input id="cm-title" required minLength={3} maxLength={120} className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ponle un título a tu publicación" />
      </div>

      <div>
        <label htmlFor="cm-body" className="mb-1 block font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale">
          Tu experiencia
        </label>
        <textarea id="cm-body" required minLength={5} maxLength={5000} rows={6} className={inputClass} value={text} onChange={(e) => setText(e.target.value)} placeholder="Cuenta tu proceso, lo que descubriste, lo que creaste…" />
        <p className="mt-1 text-right font-ui text-xs text-gold-dim">{text.length}/5000</p>
      </div>

      <div>
        <p className="mb-1 font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale">Imagen (opcional)</p>
        {imageUrl ? (
          <div className="flex flex-wrap items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt="Vista previa de tu imagen" className="h-32 w-auto rounded-lg border border-gold/30 object-cover" />
            <button type="button" className="focus-ring rounded-full border border-gold/50 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold-pale hover:bg-gold/10" onClick={() => setImageUrl("")}>
              Quitar imagen
            </button>
          </div>
        ) : (
          <label className="focus-ring inline-block cursor-pointer rounded-full border border-gold/50 px-5 py-2.5 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:bg-gold/10">
            {uploading ? "Subiendo…" : "+ Elegir imagen"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} disabled={uploading} />
          </label>
        )}
        <p className="mt-1 font-ui text-xs text-gold-dim">JPG, PNG o WebP. Se achica sola para que suba rápido (máximo 5 MB).</p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-wine-bright/40 bg-wine/10 px-4 py-3 font-ui text-sm text-wine-bright">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || uploading}
        className="focus-ring rounded-full bg-gold px-7 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
      >
        {busy ? "Publicando…" : "Publicar"}
      </button>
    </form>
  );
}
