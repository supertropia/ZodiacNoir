"use client";

import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { upload } from "@vercel/blob/client";
import {
  HEAVY_IMAGE_BYTES,
  MAX_NEWSLETTER_IMAGE_BYTES,
  MAX_NEWSLETTER_PDF_BYTES,
  NEWSLETTER_BLOB_PREFIX,
  PDF_TYPE,
  buildFolderName,
  buildImageName,
  folderDate,
  isIsoDate,
  isPdfName,
  nextImageNumber,
  type NewsletterImage,
} from "@/lib/newsletter-images";

const inputClass =
  "w-full rounded-lg border border-gold/25 bg-transparent px-4 py-2.5 font-ui text-sm text-gold-pale placeholder:text-gold-dim/60 focus:border-gold focus:outline-none";
const labelClass = "mb-1.5 block font-ui text-xs uppercase tracking-wide text-gold-dim";
const smallBtn =
  "focus-ring rounded-lg border border-gold/40 px-3 py-1.5 font-ui text-xs uppercase tracking-wide text-gold hover:bg-gold/10 disabled:opacity-50";

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

type Group = { folder: string; images: NewsletterImage[]; latest: string };

/**
 * Administrador de imágenes y PDF de los newsletters: cada newsletter tiene su carpeta, se suben varios archivos juntos
 * y cada uno muestra su enlace listo para copiar. Las imágenes pasan por la API; los PDF (más pesados) se suben directo a Vercel Blob. Cada carpeta tiene un botón que copia la lista completa
 * (nombre + enlace, en orden) para pasársela a quien arma el correo.
 */
export function NewsletterImagesManager({ siteUrl }: { siteUrl: string }) {
  const [images, setImages] = useState<NewsletterImage[]>([]);
  const [loading, setLoading] = useState(true);
  // "__new" = crear una carpeta nueva con la fecha; si no, el nombre de una carpeta que ya existe.
  const [target, setTarget] = useState("__new");
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [topic, setTopic] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState("");
  const [deleting, setDeleting] = useState("");

  const base = siteUrl.replace(/\/$/, "");
  const fullUrl = (img: NewsletterImage) => `${base}${img.path}`;

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/newsletter-images", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo cargar la lista.");
      setImages((data.images as NewsletterImage[]) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar la lista.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const groups: Group[] = useMemo(() => {
    const map = new Map<string, NewsletterImage[]>();
    for (const img of images) {
      const list = map.get(img.folder) ?? [];
      list.push(img);
      map.set(img.folder, list);
    }
    return Array.from(map.entries())
      .map(([f, list]) => ({
        folder: f,
        images: [...list].sort((a, b) => a.name.localeCompare(b.name)),
        latest: list.reduce((acc, i) => (i.uploadedAt > acc ? i.uploadedAt : acc), ""),
      }))
      .sort((a, b) => (a.latest < b.latest ? 1 : -1));
  }, [images]);

  const isNew = target === "__new";
  const dateOk = isIsoDate(date);
  const targetFolder = isNew ? (dateOk ? buildFolderName(date, topic) : "") : target;
  // La fecha que llevan los nombres de las imágenes: la del newsletter, o la de la carpeta si se suma a una existente.
  const nameDate = isNew ? date : folderDate(target) ?? date;
  const startNumber = nextImageNumber(images.filter((i) => i.folder === targetFolder).map((i) => i.name));
  const plan = files.map((file, i) => ({ file, name: dateOk || !isNew ? buildImageName(nameDate, startNumber + i, file.name) : "" }));

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    setFiles(Array.from(e.target.files ?? []));
    setError("");
    setNotice("");
  };

  const flash = (key: string) => {
    setCopied(key);
    window.setTimeout(() => setCopied((c) => (c === key ? "" : c)), 2000);
  };

  const onUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    if (!targetFolder) {
      setError("Elige la fecha del newsletter.");
      return;
    }
    if (files.length === 0) {
      setError("Elige al menos un archivo.");
      return;
    }
    setUploading(true);
    setError("");
    setNotice("");
    const problems: string[] = [];
    let ok = 0;
    for (const { file, name } of plan) {
      try {
        if (!name) throw new Error(`«${file.name}»: usa imágenes JPG, PNG o GIF, o archivos PDF.`);
        if (isPdfName(name)) {
          if (file.size > MAX_NEWSLETTER_PDF_BYTES) throw new Error(`«${file.name}» supera los 50 MB.`);
          await upload(`${NEWSLETTER_BLOB_PREFIX}${targetFolder}/${name}`, file, {
            access: "public",
            handleUploadUrl: "/api/admin/newsletter-images",
            contentType: PDF_TYPE,
          });
        } else {
          if (file.size > MAX_NEWSLETTER_IMAGE_BYTES) throw new Error(`«${file.name}» supera los 5 MB.`);
          const formData = new FormData();
          formData.append("folder", targetFolder);
          formData.append("name", name);
          formData.append("file", file);
          const res = await fetch("/api/admin/newsletter-images", { method: "POST", body: formData });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data?.error || `No se pudo subir «${file.name}».`);
        }
        ok += 1;
      } catch (err) {
        problems.push(err instanceof Error ? err.message : `No se pudo subir «${file.name}».`);
      }
    }
    setUploading(false);
    if (ok > 0) {
      setNotice(`Listo: ${ok} ${ok === 1 ? "archivo subido" : "archivos subidos"} a la carpeta «${targetFolder}».`);
      setFiles([]);
      setTarget(targetFolder);
      const input = document.getElementById("newsletter-images-input") as HTMLInputElement | null;
      if (input) input.value = "";
      await load();
    }
    if (problems.length > 0) setError(problems.join(" "));
  };

  const onCopyLink = async (img: NewsletterImage) => {
    const ok = await copyText(fullUrl(img));
    if (ok) flash(`${img.folder}/${img.name}`);
    else setError("No se pudo copiar. Selecciona el enlace y cópialo a mano.");
  };

  const onCopyList = async (g: Group) => {
    const lines = [
      `Archivos del newsletter «${g.folder}» (imágenes y PDF)`,
      "Usa estos enlaces tal cual, sin cambiarles nada. Van en orden:",
      "",
      ...g.images.flatMap((img, i) => [`${i + 1}. ${img.name}`, fullUrl(img), ""]),
    ];
    const ok = await copyText(lines.join("\n").trim());
    if (ok) flash(`list:${g.folder}`);
    else setError("No se pudo copiar la lista.");
  };

  const onDelete = async (img: NewsletterImage) => {
    const key = `${img.folder}/${img.name}`;
    if (deleting) return;
    const sure = window.confirm(
      `¿Borrar «${img.name}»?\n\nSi ese newsletter ya se envió, el archivo dejará de verse o de abrirse en los correos que ya llegaron.`
    );
    if (!sure) return;
    setDeleting(key);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/newsletter-images", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder: img.folder, name: img.name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo borrar.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo borrar.");
    } finally {
      setDeleting("");
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={onUpload} className="space-y-4 rounded-xl border border-gold/25 bg-noir-surface/40 p-5">
        <h2 className="font-display text-xl text-gold-pale">Subir imágenes y PDF</h2>

        <div>
          <label htmlFor="newsletter-target" className={labelClass}>
            ¿Dónde se guardan?
          </label>
          <select id="newsletter-target" value={target} onChange={(e) => setTarget(e.target.value)} className={inputClass}>
            <option value="__new">Un newsletter nuevo (se crea la carpeta sola)</option>
            {groups.map((g) => (
              <option key={g.folder} value={g.folder}>
                Sumar a la carpeta: {g.folder}
              </option>
            ))}
          </select>
        </div>

        {isNew && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="newsletter-date" className={labelClass}>
                Fecha del newsletter
              </label>
              <input id="newsletter-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="newsletter-topic" className={labelClass}>
                Tema (opcional)
              </label>
              <input
                id="newsletter-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value.slice(0, 60))}
                placeholder="Ej.: luna nueva en sagitario"
                autoComplete="off"
                className={inputClass}
              />
            </div>
          </div>
        )}

        <p className="font-ui text-xs text-gold-dim">
          Carpeta: <strong className="text-gold-pale">{targetFolder || "(elige una fecha)"}</strong>. Tú no escribes ningún nombre: cada
          archivo se renombra solo con la fecha, un número de orden y el nombre que ya tenía.
        </p>

        <div>
          <label htmlFor="newsletter-images-input" className={labelClass}>
            Imágenes y PDF (puedes elegir varios a la vez)
          </label>
          <input
            id="newsletter-images-input"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/gif,application/pdf,.pdf"
            onChange={onPick}
            className="block w-full font-ui text-sm text-gold-pale file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-gold/40 file:bg-transparent file:px-3 file:py-2 file:font-ui file:text-xs file:uppercase file:tracking-wide file:text-gold hover:file:bg-gold/10"
          />
          <p className="mt-1.5 font-ui text-xs text-gold-dim">
            Imágenes JPG, PNG o GIF, hasta 5 MB cada una (lo ideal: unos 600 a 1200 px de ancho y menos de 300 KB). También PDF,
            hasta 50 MB cada uno. El número de orden sigue el orden en que aparecen abajo; si quieres otro orden, elígelos en ese
            orden. Si un archivo se llama «cabecera» o «guia-luna-llena» en tu computadora, ese nombre queda dentro del nuevo.
          </p>
          {plan.length > 0 && (
            <div className="mt-3 rounded-lg border border-gold/20 bg-noir-bg/40 p-3">
              <p className="mb-1.5 font-ui text-xs uppercase tracking-wide text-gold-dim">Así van a quedar</p>
              <ul className="space-y-1 font-ui text-xs text-gold-pale">
                {plan.map(({ file, name }) => (
                  <li key={file.name + file.size} className="break-all">
                    <span className="text-gold-dim">{file.name} →</span> <strong>{name || "formato no válido"}</strong>{" "}
                    <span className="text-gold-dim">({formatSize(file.size)})</span>
                    {!isPdfName(name) && file.size > HEAVY_IMAGE_BYTES && <span className="text-gold-bright"> — pesada para un correo</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={uploading}
          className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-50"
        >
          {uploading ? "Subiendo…" : "Subir archivos"}
        </button>
      </form>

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

      <div className="space-y-6">
        <h2 className="font-display text-xl text-gold-pale">Tus carpetas</h2>
        {loading ? (
          <p className="font-ui text-sm text-gold-dim">Cargando…</p>
        ) : groups.length === 0 ? (
          <p className="font-ui text-sm text-gold-dim">Todavía no subiste archivos. Cuando subas el primero, aparecerá aquí.</p>
        ) : (
          groups.map((g) => (
            <section key={g.folder} aria-label={`Carpeta ${g.folder}`} className="rounded-xl border border-gold/25 bg-noir-surface/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg text-gold-pale">📁 {g.folder}</h3>
                  <p className="font-ui text-xs text-gold-dim">
                    {g.images.length} {g.images.length === 1 ? "archivo" : "archivos"}
                  </p>
                </div>
                <button type="button" onClick={() => onCopyList(g)} className={smallBtn}>
                  {copied === `list:${g.folder}` ? "¡Lista copiada!" : "Copiar lista para quien arma el newsletter"}
                </button>
              </div>

              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {g.images.map((img) => {
                  const key = `${img.folder}/${img.name}`;
                  return (
                    <li key={key} className="flex gap-3 rounded-lg border border-gold/20 bg-noir-bg/40 p-3">
                      <a
                        href={img.path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-gold/20 bg-noir-surface"
                        aria-label={`Abrir ${img.name} en una pestaña nueva`}
                      >
                        {isPdfName(img.name) ? (
                          <span className="text-center font-ui text-xs font-medium uppercase tracking-wide text-gold">
                            <span aria-hidden="true" className="block text-2xl">📄</span>
                            PDF
                          </span>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={img.path} alt={img.name} loading="lazy" className="h-full w-full object-cover" />
                        )}
                      </a>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-ui text-sm font-medium text-gold-pale" title={img.name}>
                          {img.name}
                        </p>
                        <p className="font-ui text-xs text-gold-dim">
                          {formatSize(img.size)}
                          {!isPdfName(img.name) && img.size > HEAVY_IMAGE_BYTES && <span className="text-gold-bright"> · pesada</span>}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button type="button" onClick={() => onCopyLink(img)} className={smallBtn}>
                            {copied === key ? "¡Copiado!" : "Copiar enlace"}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(img)}
                            disabled={deleting === key}
                            className="focus-ring rounded-lg border border-wine/50 px-3 py-1.5 font-ui text-xs uppercase tracking-wide text-wine-bright hover:bg-wine/10 disabled:opacity-50"
                          >
                            {deleting === key ? "Borrando…" : "Borrar"}
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
