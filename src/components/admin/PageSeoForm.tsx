"use client";

import { useRef, useState } from "react";
import { SEO_LIMITS, parseTags } from "@/lib/seo";
import {
  analyzePageSeo,
  effectivePageDescription,
  effectivePageTitle,
  type PageSeoValues,
  type SeoPage,
} from "@/lib/page-seo-shared";
import { CharCounter, GooglePreview, SeoChecklist, SeoField, seoInputClass } from "@/components/admin/SeoParts";

const MAX_IMAGE_MB = 4;

export function PageSeoForm({ page, initial }: { page: SeoPage; initial: PageSeoValues }) {
  const [values, setValues] = useState<PageSeoValues>(initial);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof PageSeoValues>(key: K, value: PageSeoValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setMessage(null);
  };

  const checks = analyzePageSeo(page, values);
  const tags = parseTags(values.tags);

  const uploadImage = async (file: File) => {
    setUploading(true);
    setMessage(null);
    try {
      if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
        throw new Error(
          `La imagen pesa ${(file.size / (1024 * 1024)).toFixed(1)} MB y el máximo es ${MAX_IMAGE_MB} MB. Guárdala como JPG y vuelve a subirla.`
        );
      }
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: formData });
      const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok || !data?.url) throw new Error(data?.error || `No se pudo subir la imagen (código ${res.status}).`);
      set("shareImage", data.url);
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Error al subir la imagen." });
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (uploading) {
      setMessage({ kind: "error", text: "Se está subiendo la imagen: espera a que termine antes de guardar." });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/paginas/${page.key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error || `No se pudo guardar (código ${res.status}).`);
      setMessage({ kind: "ok", text: "Guardado. Los cambios ya están en la página pública." });
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "No se pudo guardar." });
    } finally {
      setSaving(false);
    }
  };

  const crumb = page.path === "/" ? "" : page.path.slice(1).replace(/\//g, " › ");

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="page-seo-heading"
        className="overflow-hidden rounded-2xl border-2 border-gold/60 bg-noir-surface2/40 shadow-sm"
      >
        <div className="border-b-2 border-gold/40 bg-noir-surface2 px-5 py-5 sm:px-6">
          <p className="font-ui text-xs font-semibold uppercase tracking-widest text-gold">Datos para Google y redes</p>
          <h2 id="page-seo-heading" className="mt-1 font-display text-2xl text-gold-pale">
            Posicionamiento en Google (SEO)
          </h2>
          <p className="mt-2 font-ui text-sm leading-relaxed text-gold-pale/85">
            Todo lo de esta sección es opcional: si algo queda vacío, la página sigue usando el texto que tiene hoy
            («{page.currentTitle}»). Estos campos no se ven dentro de la página; son lo que lee Google y lo que aparece al
            compartirla en WhatsApp y redes.
          </p>
        </div>

        <div className="space-y-5 p-4 sm:p-6">
          <SeoField
            step={1}
            htmlFor="focusKeyword"
            label="Palabra clave principal"
            help="La búsqueda exacta que quieres posicionar. No se publica: solo activa la lista de control de más abajo."
          >
            <input
              id="focusKeyword"
              className={seoInputClass}
              maxLength={SEO_LIMITS.focusKeywordHard}
              placeholder="Ej.: signo de Aries"
              value={values.focusKeyword}
              onChange={(e) => set("focusKeyword", e.target.value)}
            />
          </SeoField>

          <SeoField
            step={2}
            htmlFor="metaTitle"
            label="Título SEO (lo que se ve en Google)"
            help="Es el título azul que aparece en los resultados de búsqueda."
          >
            <input
              id="metaTitle"
              className={seoInputClass}
              maxLength={SEO_LIMITS.metaTitleHard}
              placeholder={page.currentTitle}
              value={values.metaTitle}
              onChange={(e) => set("metaTitle", e.target.value)}
            />
            <CharCounter
              current={effectivePageTitle(page, values).length}
              limit={SEO_LIMITS.metaTitleIdeal}
              text="caracteres recomendados. Si lo completas, se usa tal cual (no se agrega «· Zodiac Noir» al final)."
            />
          </SeoField>

          <SeoField
            step={3}
            htmlFor="metaDescription"
            label="Descripción SEO (el texto bajo el título en Google)"
            help="Es el resumen gris que aparece debajo del título en los resultados."
          >
            <textarea
              id="metaDescription"
              rows={3}
              className={seoInputClass}
              maxLength={SEO_LIMITS.metaDescriptionHard}
              placeholder={page.currentDescription}
              value={values.metaDescription}
              onChange={(e) => set("metaDescription", e.target.value)}
            />
            <CharCounter
              current={effectivePageDescription(page, values).length}
              limit={SEO_LIMITS.metaDescriptionIdeal}
              text={`caracteres. Ideal: entre ${SEO_LIMITS.metaDescriptionMin} y ${SEO_LIMITS.metaDescriptionIdeal}.`}
            />
          </SeoField>

          <GooglePreview
            crumb={crumb}
            title={effectivePageTitle(page, values)}
            description={effectivePageDescription(page, values)}
            emptyTitle={page.label}
            emptyDescription="Acá aparecerá la descripción de la página."
          />

          <SeoField
            step={4}
            label="Imagen para compartir"
            help="Es la imagen que aparece al compartir la página en WhatsApp y redes. Mide ideal 1200 × 630 px. Se sube desde aquí o se pega su dirección."
          >
            <div id="shareImage" className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  className={`${seoInputClass} flex-1`}
                  placeholder="https:// (o sube un archivo)"
                  aria-label="Dirección de la imagen para compartir"
                  value={values.shareImage}
                  onChange={(e) => set("shareImage", e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="focus-ring shrink-0 rounded-full border-2 border-gold/60 px-5 py-2 font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale transition hover:bg-gold/15 disabled:opacity-50"
                >
                  {uploading ? "Subiendo…" : "Subir imagen"}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void uploadImage(file);
                  }}
                />
              </div>
              {values.shareImage && (
                <div className="flex flex-wrap items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={values.shareImage}
                    alt=""
                    className="h-28 w-auto max-w-full rounded-lg border-2 border-gold/40 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => set("shareImage", "")}
                    className="font-ui text-xs font-medium uppercase tracking-wide text-wine-bright underline hover:text-gold"
                  >
                    Quitar la imagen
                  </button>
                </div>
              )}
            </div>
          </SeoField>

          <SeoField
            step={5}
            htmlFor="coverImageAlt"
            label="Texto alternativo de la imagen"
            help="Describe la imagen con palabras reales. Lo leen Google (búsqueda de imágenes) y los lectores de pantalla."
          >
            <input
              id="coverImageAlt"
              className={seoInputClass}
              maxLength={SEO_LIMITS.altHard}
              placeholder="Ej.: Símbolo del signo de Aries sobre un fondo estrellado"
              value={values.shareImageAlt}
              onChange={(e) => set("shareImageAlt", e.target.value)}
            />
          </SeoField>

          <SeoField
            step={6}
            htmlFor="tags"
            label="Etiquetas (separadas por coma)"
            help={`Hasta ${SEO_LIMITS.tagsMaxCount}. Se publican como palabras clave de la página.${
              tags.length > 0 ? ` Llevas ${tags.length}.` : ""
            }`}
          >
            <input
              id="tags"
              className={seoInputClass}
              placeholder="Ej.: Aries, signo de Aries, características de Aries, signos de fuego"
              value={values.tags}
              onChange={(e) => set("tags", e.target.value)}
            />
          </SeoField>

          <SeoChecklist checks={checks} />
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="focus-ring rounded-full bg-gold px-8 py-3 font-ui text-sm font-semibold uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
        >
          {saving ? "Guardando…" : "Guardar SEO de esta página"}
        </button>
        {message && (
          <p
            role={message.kind === "error" ? "alert" : "status"}
            className={`font-ui text-sm ${message.kind === "error" ? "text-wine-bright" : "text-gold-pale"}`}
          >
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}
