"use client";

import { useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { upload as blobUpload } from "@vercel/blob/client";
import { FormSection } from "@/components/admin/FormSection";
import { slugify } from "@/lib/slugify";
import { SEO_LIMITS, parseTags } from "@/lib/seo";
import { READING_FAQ_MAX_ITEMS } from "@/lib/reading-service-input";
import { READING_FORM_TYPES, READING_PDF_NOTE_DEFAULT, type ReadingFormType } from "@/lib/lecturas";

export type ReadingServiceFormValues = {
  id?: string;
  slug: string;
  name: string;
  eyebrow: string;
  priceUsd: string;
  summary: string;
  description: string;
  includes: string;
  idealFor: string;
  cta: string;
  formType: ReadingFormType;
  coverImage: string;
  coverImageAlt: string;
  sampleImages: string[];
  samplePages: string[];
  faq: { question: string; answer: string }[];
  /** Aclaraciones sobre los PDF. Vacío: la web usa el texto estándar. */
  pdfNote: string;
  /** PDF de ejemplo de la carta (diseño para imprimir). Vacío: no se muestra el botón. */
  chartPdf: string;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  tags: string;
  published: boolean;
  /** true si ya tiene pedidos: el identificador no se puede cambiar. */
  hasOrders?: boolean;
};

export const EMPTY_READING_SERVICE: ReadingServiceFormValues = {
  slug: "",
  name: "",
  eyebrow: "",
  priceUsd: "",
  summary: "",
  description: "",
  includes: "",
  idealFor: "",
  cta: "",
  formType: "natal",
  coverImage: "",
  coverImageAlt: "",
  sampleImages: [],
  samplePages: [],
  faq: [],
  pdfNote: "",
  chartPdf: "",
  metaTitle: "",
  metaDescription: "",
  focusKeyword: "",
  tags: "",
  published: false,
};

const inputClass =
  "focus-ring w-full rounded-xl border border-gold/40 bg-noir-bg px-4 py-3 font-ui text-sm text-gold-pale placeholder:text-gold-dim/70 focus:border-gold";
// Los campos de SEO son más grandes y de borde marcado, como en los artículos del blog, para distinguirlos a simple vista.
const seoInputClass =
  "w-full rounded-lg border-2 border-gold/60 bg-noir-bg px-4 py-3 font-ui text-base text-gold-pale placeholder:text-gold-dim/70 focus:border-gold-bright focus:outline-none focus:ring-4 focus:ring-gold/25";
const labelClass = "mb-1 block font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale";
const hintClass = "mt-1 font-ui text-xs leading-relaxed text-gold-dim";
const smallButton =
  "focus-ring rounded-full border border-gold/50 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:bg-gold/10";

const isPdfUrl = (u: string) => /\.pdf($|[?#])/i.test(u);

function Counter({ value, ideal, hard }: { value: number; ideal: number; hard: number }) {
  const tone = value > hard ? "text-wine-bright" : value > ideal ? "text-gold-bright" : "text-gold-dim";
  return (
    <span className={`font-ui text-xs ${tone}`}>
      {value} / {ideal} caracteres recomendados
    </span>
  );
}

export function ReadingServiceForm({ initial }: { initial?: ReadingServiceFormValues }) {
  const router = useRouter();
  const [values, setValues] = useState<ReadingServiceFormValues>(initial ?? EMPTY_READING_SERVICE);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [uploading, setUploading] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editing = Boolean(initial?.id);

  const set = <K extends keyof ReadingServiceFormValues>(key: K, value: ReadingServiceFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const onNameChange = (name: string) => {
    set("name", name);
    if (!slugTouched) set("slug", slugify(name));
  };

  const upload = async (file: File, tag: string): Promise<string | null> => {
    setUploading(tag);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Error al subir la imagen");
      return data.url as string;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al subir la imagen");
      return null;
    } finally {
      setUploading(null);
    }
  };

  const onCover = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const url = await upload(file, "cover");
    if (url) set("coverImage", url);
  };

  const addImages = (key: "sampleImages" | "samplePages") => async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    for (const file of files) {
      const url = await upload(file, key);
      if (url) setValues((v) => ({ ...v, [key]: [...v[key].filter((u) => !(key === "samplePages" && isPdfUrl(u))), url] }));
    }
  };

  // El informe de ejemplo también puede ser un solo PDF: se sube directo a Vercel Blob y reemplaza las páginas sueltas.
  const onSamplePdf = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    if (file.type !== "application/pdf") {
      setError("El informe de ejemplo tiene que ser un PDF.");
      return;
    }
    setUploading("samplePdf");
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const blob = await blobUpload(`zodiac-noir/lectura-ejemplo-${Date.now()}-${safeName}`, file, {
        access: "public",
        handleUploadUrl: "/api/admin/upload-pdf",
        contentType: "application/pdf",
      });
      setValues((v) => ({ ...v, samplePages: [blob.url] }));
    } catch (err) {
      console.error("Error subiendo el PDF de ejemplo:", err);
      setError("No se pudo subir el PDF de ejemplo. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setUploading(null);
    }
  };

  // PDF de ejemplo de la carta (el diseño para imprimir, hecho de imágenes): se sube directo a Vercel Blob.
  const onChartPdf = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    if (file.type !== "application/pdf") {
      setError("El ejemplo de la carta tiene que ser un PDF.");
      return;
    }
    setUploading("chartPdf");
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const blob = await blobUpload(`zodiac-noir/lectura-carta-ejemplo-${Date.now()}-${safeName}`, file, {
        access: "public",
        handleUploadUrl: "/api/admin/upload-pdf",
        contentType: "application/pdf",
      });
      set("chartPdf", blob.url);
    } catch (err) {
      console.error("Error subiendo el PDF de la carta:", err);
      setError("No se pudo subir el PDF de la carta. Revisa tu conexión (el máximo es 100 MB) e inténtalo de nuevo.");
    } finally {
      setUploading(null);
    }
  };

  const moveItem = (key: "sampleImages" | "samplePages", index: number, delta: number) =>
    setValues((v) => {
      const list = [...v[key]];
      const target = index + delta;
      if (target < 0 || target >= list.length) return v;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...v, [key]: list };
    });

  const removeItem = (key: "sampleImages" | "samplePages", index: number) =>
    setValues((v) => ({ ...v, [key]: v[key].filter((_, i) => i !== index) }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (values.faq.some((f) => !f.question.trim() || !f.answer.trim())) {
      setError("Hay una pregunta frecuente incompleta: escribe la pregunta y su respuesta, o quítala.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/admin/reading-services/${initial!.id}` : "/api/admin/reading-services", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          includes: values.includes.split("\n").map((l) => l.trim()).filter(Boolean),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo guardar el servicio.");
      router.push("/admin/lecturas/servicios");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el servicio.");
      setSaving(false);
    }
  };

  const tags = parseTags(values.tags);

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      {/* 1. Datos básicos */}
      <FormSection
        id="basicos"
        eyebrow="Paso 1"
        title="Datos del servicio"
        help="Lo que se ve en la tarjeta del servicio y en la portada del sitio."
      >
        <div className="space-y-5 p-5 sm:p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="rs-name" className={labelClass}>Nombre del servicio</label>
              <input id="rs-name" required className={inputClass} value={values.name} onChange={(e) => onNameChange(e.target.value)} placeholder="Ej.: Sinastría" />
            </div>
            <div>
              <label htmlFor="rs-eyebrow" className={labelClass}>Frase corta sobre el nombre</label>
              <input id="rs-eyebrow" className={inputClass} value={values.eyebrow} onChange={(e) => set("eyebrow", e.target.value)} placeholder="Ej.: Cómo dialogan dos cartas" />
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            <div>
              <label htmlFor="rs-price" className={labelClass}>Precio en USD</label>
              <input id="rs-price" required inputMode="decimal" className={inputClass} value={values.priceUsd} onChange={(e) => set("priceUsd", e.target.value)} placeholder="Ej.: 55" />
              <p className={hintClass}>Los miembros verán su descuento sobre este precio de lista.</p>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="rs-cta" className={labelClass}>Texto del botón</label>
              <input id="rs-cta" className={inputClass} value={values.cta} onChange={(e) => set("cta", e.target.value)} placeholder="Ej.: Pedir mi sinastría" />
            </div>
          </div>
          <div>
            <label htmlFor="rs-summary" className={labelClass}>Resumen (una o dos frases)</label>
            <textarea id="rs-summary" required rows={3} maxLength={600} className={inputClass} value={values.summary} onChange={(e) => set("summary", e.target.value)} />
          </div>
          <div>
            <label htmlFor="rs-ideal" className={labelClass}>Para quién es</label>
            <input id="rs-ideal" className={inputClass} value={values.idealFor} onChange={(e) => set("idealFor", e.target.value)} placeholder="Ej.: Para parejas, familias y socios que quieren entenderse mejor." />
          </div>
          <div>
            <label htmlFor="rs-form" className={labelClass}>Qué datos pide el formulario</label>
            <select id="rs-form" className={inputClass} value={values.formType} onChange={(e) => set("formType", e.target.value as ReadingFormType)}>
              {READING_FORM_TYPES.map((t) => (
                <option key={t.value} value={t.value} className="bg-day-surface text-day-ink">{t.label}</option>
              ))}
            </select>
            <p className={hintClass}>{READING_FORM_TYPES.find((t) => t.value === values.formType)?.hint}</p>
          </div>
          <div>
            <label htmlFor="rs-slug" className={labelClass}>Identificador (dirección interna)</label>
            <input
              id="rs-slug"
              className={inputClass}
              value={values.slug}
              disabled={Boolean(initial?.hasOrders)}
              onChange={(e) => {
                setSlugTouched(true);
                set("slug", slugify(e.target.value));
              }}
            />
            <p className={hintClass}>
              {initial?.hasOrders ? "Ya tiene pedidos, por eso no se puede cambiar." : "Se arma solo con el nombre. Sirve para el enlace /lecturas?servicio=…"}
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-gold/30 bg-noir-bg/40 px-4 py-3 font-ui text-sm text-gold-pale">
            <input type="checkbox" checked={values.published} onChange={(e) => set("published", e.target.checked)} className="h-4 w-4 accent-[#C9A24B]" />
            <span>
              <strong>Publicado</strong>: se muestra en la página de Lecturas. Si lo desmarcas, solo lo ves tú (para probarlo).
            </span>
          </label>
        </div>
      </FormSection>

      {/* 2. Descripción detallada */}
      <FormSection
        id="descripcion"
        eyebrow="Paso 2"
        title="Descripción detallada y qué incluye"
        help="Para que la persona sepa exactamente qué está comprando. Aparecen en segmentos que se abren con el «+»."
      >
        <div className="space-y-5 p-5 sm:p-6">
          <div>
            <label htmlFor="rs-desc" className={labelClass}>Descripción detallada</label>
            <textarea id="rs-desc" rows={10} maxLength={8000} className={inputClass} value={values.description} onChange={(e) => set("description", e.target.value)} />
            <p className={hintClass}>Separa los párrafos con una línea en blanco.</p>
          </div>
          <div>
            <label htmlFor="rs-includes" className={labelClass}>Qué incluye (un punto por línea)</label>
            <textarea id="rs-includes" rows={7} className={inputClass} value={values.includes} onChange={(e) => set("includes", e.target.value)} />
          </div>
        </div>
      </FormSection>

      {/* 3. Preguntas frecuentes */}
      <FormSection
        id="preguntas"
        eyebrow="Paso 3"
        title="Preguntas frecuentes del servicio"
        help="Cada una se ve como un segmento con «+» que despliega la respuesta. También ayudan al posicionamiento en Google."
      >
        <div className="space-y-4 p-5 sm:p-6">
          {values.faq.map((item, i) => (
            <div key={i} className="space-y-3 rounded-xl border border-gold/30 bg-noir-bg/40 p-4">
              <div>
                <label htmlFor={`rs-q-${i}`} className={labelClass}>Pregunta {i + 1}</label>
                <input id={`rs-q-${i}`} className={inputClass} maxLength={SEO_LIMITS.faqQuestionHard} value={item.question} onChange={(e) => set("faq", values.faq.map((f, j) => (j === i ? { ...f, question: e.target.value } : f)))} />
              </div>
              <div>
                <label htmlFor={`rs-a-${i}`} className={labelClass}>Respuesta</label>
                <textarea id={`rs-a-${i}`} rows={3} className={inputClass} maxLength={SEO_LIMITS.faqAnswerHard} value={item.answer} onChange={(e) => set("faq", values.faq.map((f, j) => (j === i ? { ...f, answer: e.target.value } : f)))} />
              </div>
              <button type="button" className={smallButton} onClick={() => set("faq", values.faq.filter((_, j) => j !== i))}>Quitar esta pregunta</button>
            </div>
          ))}
          {values.faq.length < READING_FAQ_MAX_ITEMS && (
            <button type="button" className={smallButton} onClick={() => set("faq", [...values.faq, { question: "", answer: "" }])}>
              + Agregar pregunta
            </button>
          )}
        </div>
      </FormSection>

      {/* 4. Imágenes y ejemplo */}
      <FormSection
        id="imagenes"
        eyebrow="Paso 4"
        title="Imágenes y ejemplo de muestra"
        help="La portada y las imágenes de muestra se ven en la tarjeta. Las páginas del ejemplo se abren con el botón «Ver informe de ejemplo»."
      >
        <div className="space-y-7 p-5 sm:p-6">
          <div>
            <p className={labelClass}>Portada del servicio</p>
            <div className="flex flex-wrap items-center gap-3">
              <input className={`${inputClass} flex-1`} aria-label="Dirección de la portada" value={values.coverImage} onChange={(e) => set("coverImage", e.target.value)} placeholder="https://…" />
              <label className={`${smallButton} cursor-pointer`}>
                {uploading === "cover" ? "Subiendo…" : "Subir"}
                <input type="file" accept="image/*" className="sr-only" onChange={onCover} />
              </label>
            </div>
            {values.coverImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={values.coverImage} alt="" className="mt-3 h-32 w-auto rounded-lg border border-gold/30 object-cover" />
            )}
          </div>

          {(["sampleImages", "samplePages"] as const).map((key) => (
            <div key={key}>
              <p className={labelClass}>
                {key === "sampleImages" ? "Imágenes de muestra (se ven como miniaturas)" : "Páginas del informe de ejemplo (una persona ficticia)"}
              </p>
              {key === "samplePages" && (
                <>
                  <p className={hintClass}>
                    Lo más simple: sube <strong>un solo PDF</strong> de ejemplo. En la tarjeta del servicio aparece el botón «Ver informe de ejemplo (PDF)», que lo abre
                    en un visor a pantalla completa dentro de la misma página (sin botón de descarga).
                  </p>
                  <label className={`${smallButton} mt-3 inline-block cursor-pointer`}>
                    {uploading === "samplePdf" ? "Subiendo PDF…" : values.samplePages.some(isPdfUrl) ? "Reemplazar PDF de ejemplo" : "Subir PDF de ejemplo"}
                    <input type="file" accept="application/pdf" className="sr-only" onChange={onSamplePdf} />
                  </label>
                  <p className={`${hintClass} mt-4`}>
                    O, si prefieres un visor página por página, sube las páginas como imágenes (JPG o PNG) en orden. <strong>La última página se difumina</strong> con
                    puntos suspensivos: pon al final la que quieres que quede «cortada». Si subes imágenes, se quita el PDF.
                  </p>
                </>
              )}
              <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {values[key].map((src, i) => (
                  <li key={src + i} className="rounded-lg border border-gold/30 bg-noir-bg/40 p-2">
                    {isPdfUrl(src) ? (
                      <a href={src} target="_blank" rel="noopener noreferrer" className="flex h-28 w-full items-center justify-center rounded border border-gold/30 text-center font-ui text-xs text-gold-pale underline">
                        PDF de ejemplo cargado (abrir)
                      </a>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={src} alt="" className="h-28 w-full rounded object-cover" />
                    )}
                    <div className="mt-2 flex items-center justify-between gap-1 font-ui text-xs">
                      <span className="text-gold-dim">{i + 1}</span>
                      <span className="flex gap-1">
                        <button type="button" aria-label="Mover antes" className="rounded border border-gold/40 px-2 py-1" onClick={() => moveItem(key, i, -1)}>◀</button>
                        <button type="button" aria-label="Mover después" className="rounded border border-gold/40 px-2 py-1" onClick={() => moveItem(key, i, 1)}>▶</button>
                        <button type="button" aria-label="Quitar" className="rounded border border-wine/60 px-2 py-1 text-wine-bright" onClick={() => removeItem(key, i)}>✕</button>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              <label className={`${smallButton} mt-3 inline-block cursor-pointer`}>
                {uploading === key ? "Subiendo…" : "+ Agregar imágenes"}
                <input type="file" accept="image/*" multiple className="sr-only" onChange={addImages(key)} />
              </label>
            </div>
          ))}

          <div>
            <p className={labelClass}>PDF de ejemplo de la carta (el diseño para imprimir)</p>
            <p className={hintClass}>
              Opcional. Sube un PDF de ejemplo de la carta que se entrega (puede estar hecho de imágenes). Si lo subes, en la tarjeta del servicio aparece el
              botón «Ver ejemplo de la carta (PDF)», que lo abre en el mismo visor que el informe. Si no subes nada, ese botón no aparece. Máximo 100 MB.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className={`${smallButton} inline-block cursor-pointer`}>
                {uploading === "chartPdf" ? "Subiendo PDF…" : values.chartPdf ? "Reemplazar PDF de la carta" : "Subir PDF de la carta"}
                <input type="file" accept="application/pdf" className="sr-only" onChange={onChartPdf} />
              </label>
              {values.chartPdf && (
                <>
                  <a href={values.chartPdf} target="_blank" rel="noopener noreferrer" className="font-ui text-xs text-gold-pale underline">
                    PDF de la carta cargado (abrir)
                  </a>
                  <button type="button" className="rounded border border-wine/60 px-3 py-1.5 font-ui text-xs text-wine-bright" onClick={() => set("chartPdf", "")}>
                    Quitar
                  </button>
                </>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="rs-pdfnote" className={labelClass}>Aclaraciones sobre los PDF</label>
            <p className={hintClass}>
              Se ve en la web, justo debajo del botón «Ver informe de ejemplo» de este servicio. Sirve, por ejemplo, para aclarar que la extensión del
              informe puede variar. Si lo dejas vacío, se ve el texto estándar: «{READING_PDF_NOTE_DEFAULT}»
            </p>
            <textarea
              id="rs-pdfnote"
              rows={3}
              maxLength={1200}
              className={`${inputClass} mt-2`}
              value={values.pdfNote}
              onChange={(e) => set("pdfNote", e.target.value)}
              placeholder={READING_PDF_NOTE_DEFAULT}
            />
            <p className={hintClass}>{values.pdfNote.length} / 1200 caracteres</p>
          </div>
        </div>
      </FormSection>

      {/* 5. SEO (destacado) */}
      <section
        aria-labelledby="seo-heading"
        className="overflow-hidden rounded-2xl border-4 border-gold bg-gold/10 shadow-lg"
      >
        <div className="border-b-4 border-gold bg-gold/25 px-5 py-4 sm:px-6">
          <p className="font-ui text-xs font-semibold uppercase tracking-widest text-gold-pale">Paso 5 · Google</p>
          <h2 id="seo-heading" className="mt-1 font-display text-2xl text-gold-pale">Posicionamiento en Google (SEO)</h2>
          <p className="mt-2 font-ui text-sm text-gold-pale/90">
            Los mismos campos que los artículos. Todos son opcionales: si los dejas vacíos, Google usa el nombre y el resumen del servicio.
          </p>
        </div>
        <div className="space-y-6 p-5 sm:p-6">
          <div>
            <label htmlFor="rs-kw" className={labelClass}>Palabra clave principal</label>
            <input id="rs-kw" className={seoInputClass} maxLength={SEO_LIMITS.focusKeywordHard} value={values.focusKeyword} onChange={(e) => set("focusKeyword", e.target.value)} placeholder="Ej.: sinastría online" />
            <p className={hintClass}>La búsqueda con la que quieres que te encuentren.</p>
          </div>
          <div>
            <label htmlFor="rs-mt" className={labelClass}>Título SEO (lo que se ve en Google)</label>
            <input id="rs-mt" className={seoInputClass} maxLength={SEO_LIMITS.metaTitleHard} value={values.metaTitle} onChange={(e) => set("metaTitle", e.target.value)} />
            <Counter value={values.metaTitle.length} ideal={SEO_LIMITS.metaTitleIdeal} hard={SEO_LIMITS.metaTitleHard} />
          </div>
          <div>
            <label htmlFor="rs-md" className={labelClass}>Descripción SEO (el texto bajo el título en Google)</label>
            <textarea id="rs-md" rows={3} className={seoInputClass} maxLength={SEO_LIMITS.metaDescriptionHard} value={values.metaDescription} onChange={(e) => set("metaDescription", e.target.value)} />
            <Counter value={values.metaDescription.length} ideal={SEO_LIMITS.metaDescriptionIdeal} hard={SEO_LIMITS.metaDescriptionHard} />
          </div>
          <div>
            <label htmlFor="rs-alt" className={labelClass}>Texto alternativo de la portada</label>
            <input id="rs-alt" className={seoInputClass} maxLength={SEO_LIMITS.altHard} value={values.coverImageAlt} onChange={(e) => set("coverImageAlt", e.target.value)} placeholder="Describe la imagen en pocas palabras" />
          </div>
          <div>
            <label htmlFor="rs-tags" className={labelClass}>Etiquetas (separadas por comas)</label>
            <input id="rs-tags" className={seoInputClass} value={values.tags} onChange={(e) => set("tags", e.target.value)} placeholder="sinastría, compatibilidad, astrología de pareja" />
            <p className={hintClass}>{tags.length} de {SEO_LIMITS.tagsMaxCount} etiquetas.</p>
          </div>
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-xl border border-wine-bright/40 bg-wine/10 px-4 py-3 font-ui text-sm text-wine-bright">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving || uploading !== null}
          className="focus-ring rounded-full bg-gold px-7 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
        >
          {saving ? "Guardando…" : editing ? "Guardar cambios" : "Crear servicio"}
        </button>
        <button type="button" className={smallButton} onClick={() => router.push("/admin/lecturas/servicios")}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
