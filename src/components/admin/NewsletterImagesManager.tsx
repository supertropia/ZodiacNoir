"use client";

import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { HEAVY_IMAGE_BYTES, cleanFolderName, type NewsletterImage } from "@/lib/newsletter-images";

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
 * Administrador de imágenes de los newsletters: cada newsletter tiene su carpeta, se suben varias imágenes juntas
 * y cada una muestra su enlace listo para copiar. Cada carpeta tiene un botón que copia la lista completa
 * (nombre + enlace, en orden) para pasársela a quien arma el correo.
 */
export function NewsletterImagesManager({ siteUrl }: { siteUrl: string }) {
  const [images, setImages] = useState<NewsletterImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [folder, setFolder] = useState("");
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

  const cleanedFolder = cleanFolderName(folder);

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
    if (!cleanedFolder) {
      setError("Escribe primero el nombre de la carpeta del newsletter (por ejemplo: 2026-12-15-luna-nueva).");
      return;
    }
    if (files.length === 0) {
      setError("Elige al menos una imagen.");
      return;
    }
    setUploading(true);
    setError("");
    setNotice("");
    const problems: string[] = [];
    let ok = 0;
    for (const file of files) {
      try {
        const formData = new FormData();
        formData.append("folder", cleanedFolder);
        formData.append("file", file);
        const res = await fetch("/api/admin/newsletter-images", { method: "POST", body: formData });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || `No se pudo subir «${file.name}».`);
        ok += 1;
      } catch (err) {
        problems.push(err instanceof Error ? err.message : `No se pudo subir «${file.name}».`);
      }
    }
    setUploading(false);
    if (ok > 0) {
      setNotice(`Listo: ${ok} ${ok === 1 ? "imagen subida" : "imágenes subidas"} a la carpeta «${cleanedFolder}».`);
      setFiles([]);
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
      `Imágenes del newsletter «${g.folder}»`,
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
      `¿Borrar «${img.name}»?\n\nSi ese newsletter ya se envió, la imagen dejará de verse en los correos que ya llegaron.`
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
        <h2 className="font-display text-xl text-gold-pale">Subir imágenes</h2>

        <div>
          <label htmlFor="newsletter-folder" className={labelClass}>
            Carpeta del newsletter
          </label>
          <input
            id="newsletter-folder"
            list="newsletter-folders"
            value={folder}
            onChange={(e) => setFolder(e.target.value.slice(0, 80))}
            placeholder="Ej.: 2026-12-15-luna-nueva"
            autoComplete="off"
            className={inputClass}
          />
          <datalist id="newsletter-folders">
            {groups.map((g) => (
              <option key={g.folder} value={g.folder} />
            ))}
          </datalist>
          <p className="mt-1.5 font-ui text-xs text-gold-dim">
            Usa un nombre por newsletter, empezando con la fecha para que queden ordenados. Si la carpeta ya existe, las imágenes se
            suman a ella.
            {folder && cleanedFolder !== folder && (
              <>
                {" "}
                Se guardará como: <strong className="text-gold-pale">{cleanedFolder || "(nombre no válido)"}</strong>
              </>
            )}
          </p>
        </div>

        <div>
          <label htmlFor="newsletter-images-input" className={labelClass}>
            Imágenes (puedes elegir varias a la vez)
          </label>
          <input
            id="newsletter-images-input"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/gif"
            onChange={onPick}
            className="block w-full font-ui text-sm text-gold-pale file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-gold/40 file:bg-transparent file:px-3 file:py-2 file:font-ui file:text-xs file:uppercase file:tracking-wide file:text-gold hover:file:bg-gold/10"
          />
          <p className="mt-1.5 font-ui text-xs text-gold-dim">
            Formatos JPG, PNG o GIF, hasta 5 MB cada una. Lo ideal: unos 600 a 1200 px de ancho y menos de 300 KB. Si quieres que
            queden en un orden claro, ponles número al nombre antes de subirlas (01-cabecera.jpg, 02-luna.jpg…). Si una imagen con
            el mismo nombre ya existe en esa carpeta, no se pisa.
          </p>
          {files.length > 0 && (
            <ul className="mt-2 space-y-0.5 font-ui text-xs text-gold-pale">
              {files.map((f) => (
                <li key={f.name + f.size}>
                  {f.name} · {formatSize(f.size)}
                  {f.size > HEAVY_IMAGE_BYTES && <span className="text-gold-bright"> — pesada para un correo</span>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="submit"
          disabled={uploading}
          className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-50"
        >
          {uploading ? "Subiendo…" : "Subir imágenes"}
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
          <p className="font-ui text-sm text-gold-dim">Todavía no subiste imágenes. Cuando subas la primera, aparecerá aquí.</p>
        ) : (
          groups.map((g) => (
            <section key={g.folder} aria-label={`Carpeta ${g.folder}`} className="rounded-xl border border-gold/25 bg-noir-surface/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg text-gold-pale">📁 {g.folder}</h3>
                  <p className="font-ui text-xs text-gold-dim">
                    {g.images.length} {g.images.length === 1 ? "imagen" : "imágenes"}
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
                        className="h-20 w-20 shrink-0 overflow-hidden rounded-md border border-gold/20 bg-noir-surface"
                        aria-label={`Abrir ${img.name} en una pestaña nueva`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.path} alt={img.name} loading="lazy" className="h-full w-full object-cover" />
                      </a>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-ui text-sm font-medium text-gold-pale" title={img.name}>
                          {img.name}
                        </p>
                        <p className="font-ui text-xs text-gold-dim">
                          {formatSize(img.size)}
                          {img.size > HEAVY_IMAGE_BYTES && <span className="text-gold-bright"> · pesada</span>}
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
