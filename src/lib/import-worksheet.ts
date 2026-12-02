// Lectura del «documento de trabajo» de un artículo (el Word con la ficha SEO en tablas y, más abajo, el artículo).
//
// Ese Word tiene dos partes:
//  1. La ficha de trabajo, que no se publica: tablas numeradas con los datos para Google (palabra clave, título SEO,
//     descripción SEO, etiquetas, preguntas frecuentes), una tabla de datos de apoyo (título, dirección, categoría, fecha,
//     portada), la tabla de enlaces internos y la tabla de imágenes con su texto alternativo.
//  2. El artículo, que empieza después de la línea «ZODIAC NOIR · EFEMÉRIDES»: título, copete, línea del evento y texto,
//     con marcas como «[TABLA 1 — ver imagen adjunta: …]» donde van las imágenes.
//
// Este archivo solo trabaja con HTML y texto (no depende del navegador ni del servidor), así que se usa igual en el
// panel y en las pruebas.

import {
  decodeEntities,
  escapeHtml,
  normalizeText,
  stripQuotes,
  type Block,
  type Field,
  type FieldKey,
  type TemplateParse,
} from "@/lib/import-template";

export type SheetImage = { label: string; name: string; file: string; alt: string };

export type WorkSheet = {
  /** Los datos de la ficha, con la misma forma que los de un Word de instrucciones: el resto del importador los usa igual. */
  parse: TemplateParse;
  /** Los párrafos del artículo (sin la ficha, sin el título ni el copete). */
  body: Block[];
  /** Tabla de imágenes de la ficha: cada «Tabla 1», «Carta 1»… con su archivo y su texto alternativo. */
  images: SheetImage[];
  /** Nota de la ficha que pide una carta astral después de cierta sección. */
  carta: { section: string; alt: string } | null;
  /** Avisos de lo que se hizo al leer (por ejemplo, qué línea se omitió). */
  notes: string[];
};

function cellText(inner: string): string {
  return decodeEntities(inner.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]*>/g, ""))
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** Filas y celdas de una tabla (las celdas combinadas cuentan como una sola). */
export function tableRows(html: string): string[][] {
  const rows: string[][] = [];
  for (const r of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells: string[] = [];
    for (const c of r[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)) cells.push(cellText(c[1]));
    rows.push(cells);
  }
  return rows;
}

const oneLine = (text: string) => text.replace(/\s*\n\s*/g, " ").replace(/\s+/g, " ").trim();

function field(text: string): Field {
  return { text, blocks: [{ html: `<p>${escapeHtml(text)}</p>`, text, tag: "p" }] };
}

/** «/articulos/mi-articulo» o «https://…/articulos/mi-articulo/» → «mi-articulo». */
function lastSegment(path: string): string {
  const clean = path.trim().split(/[?#]/)[0].replace(/\/+$/, "");
  return clean.slice(clean.lastIndexOf("/") + 1);
}

/** ¿El texto es la línea que abre el artículo («ZODIAC NOIR · EFEMÉRIDES»), y no la del documento de trabajo? */
function isKicker(text: string): boolean {
  const n = normalizeText(text);
  return /^zodiac noir\b/.test(n) && !n.includes("documento de trabajo") && !n.includes("uso editorial") && n.length < 60;
}

export function parseWorkSheet(blocks: Block[]): WorkSheet | null {
  const fields: Partial<Record<FieldKey, Field>> = {};
  const links: string[] = [];
  const images: SheetImage[] = [];
  const notes: string[] = [];
  let numbered = 0;

  for (const block of blocks) {
    if (block.tag !== "table") continue;
    const rows = tableRows(block.html);
    if (rows.length === 0 || rows[0].length === 0) continue;
    const header = rows[0].map(normalizeText);
    const first = header[0] ?? "";

    // Tablas numeradas de la ficha SEO: «1 · Palabra clave principal», «2 · Título SEO», …
    const num = first.match(/^\d+\s*[·.:\-]\s*(.+)$/);
    if (num) {
      const label = num[1];
      const value = rows[1]?.[0] ?? "";
      if (label.startsWith("palabra clave")) fields.palabra_clave = field(oneLine(value));
      else if (label.startsWith("titulo seo")) fields.titulo_seo = field(oneLine(value));
      else if (label.startsWith("descripcion seo")) fields.descripcion_seo = field(oneLine(value));
      else if (label.startsWith("etiquetas")) fields.etiquetas = field(oneLine(value));
      else if (label.startsWith("preguntas frecuentes")) {
        const lines = rows
          .slice(1)
          .map((r) => r[0] ?? "")
          .join("\n")
          .split("\n")
          .filter((l) => !/^pregunta\s*\d+\s*$/i.test(l.trim()));
        fields.faq = field(lines.join("\n"));
      } else continue;
      numbered += 1;
      continue;
    }

    // Tabla de enlaces internos: Estado | Artículo destino | Texto ancla | Dónde enlazar | URL.
    const iAnchor = header.findIndex((h) => h.includes("texto ancla"));
    if (iAnchor !== -1) {
      const iWhere = header.findIndex((h) => h.includes("donde enlazar"));
      const iUrl = header.findIndex((h) => h === "url" || h.includes("url"));
      for (const row of rows.slice(1)) {
        const anchor = stripQuotes(oneLine(row[iAnchor] ?? ""));
        const href = oneLine(row[iUrl === -1 ? row.length - 1 : iUrl] ?? "");
        const where = iWhere === -1 ? "" : oneLine(row[iWhere] ?? "");
        if (anchor && href) links.push(`${anchor} -> ${href}${where ? ` | en: ${where}` : ""}`);
      }
      continue;
    }

    // Tabla de imágenes: N.º | Nombre | Archivo | Texto alternativo (alt) sugerido.
    const iFile = header.findIndex((h) => h === "archivo");
    if (iFile !== -1) {
      const iName = header.findIndex((h) => h === "nombre");
      const iAlt = header.findIndex((h) => h.includes("alt"));
      for (const row of rows.slice(1)) {
        const file = oneLine(row[iFile] ?? "");
        if (!file) continue;
        images.push({
          label: oneLine(row[0] ?? ""),
          name: oneLine(iName === -1 ? "" : row[iName] ?? ""),
          file,
          alt: oneLine(iAlt === -1 ? "" : row[iAlt] ?? ""),
        });
      }
      continue;
    }

    // Tabla de datos de apoyo: filas «Etiqueta | Valor».
    for (const row of rows) {
      if (row.length < 2) continue;
      const label = normalizeText(row[0]);
      const value = oneLine(row[1]);
      if (!value) continue;
      if (label.startsWith("titulo del articulo")) fields.titulo = field(value);
      else if (label.startsWith("slug")) fields.slug = field(lastSegment(value));
      else if (label === "categoria") fields.categoria = field(value);
      else if (label.startsWith("fecha de publicacion")) fields.fecha = field(value);
      else if (label.startsWith("producto del cierre")) fields.producto_destacado = field(value);
      else if (label.startsWith("portada")) fields.alt_portada = field(value);
    }
  }

  if (numbered < 2) return null;

  // Nota de la ficha que pide una carta astral: «Carta astral del evento: [… ubicar tras la sección I; alt sugerido: «…»]».
  let carta: WorkSheet["carta"] = null;
  const kickerAt = blocks.findIndex((b, i) => b.tag === "p" && i > 0 && isKicker(b.text));
  for (const b of kickerAt === -1 ? blocks : blocks.slice(0, kickerAt)) {
    if (b.tag === "table") continue;
    const m = b.text.match(/carta astral[^:]*:.*?(?:tras|despu[eé]s de|luego de)\s+la\s+secci[oó]n\s+([IVXLC]+)\b.*?alt sugerido\s*:\s*[«"“]([^»"”]+)[»"”]/i);
    if (m) {
      carta = { section: m[1].toUpperCase(), alt: oneLine(m[2]) };
      break;
    }
  }

  // El artículo: lo que está después de la línea «ZODIAC NOIR · …».
  let body: Block[];
  if (kickerAt !== -1) {
    body = blocks.slice(kickerAt + 1);
  } else {
    let lastTable = -1;
    blocks.forEach((b, i) => {
      if (b.tag === "table") lastTable = i;
    });
    body = blocks.slice(lastTable + 1);
    notes.push("No encontré la línea «ZODIAC NOIR · …» que abre el artículo: usé como texto lo que está después de la última tabla.");
  }

  // Título (se usa el de la ficha), copete y línea del evento («… · Lectura de 9 minutos»).
  const title = normalizeText(fields.titulo?.text ?? "");
  let excerpt = "";
  const kept: Block[] = [];
  let seenH2 = false;
  body.forEach((b, i) => {
    if (/^h[1-2]$/.test(b.tag)) seenH2 = true;
    if (i < 6 && !seenH2 && b.tag === "p") {
      if (title && normalizeText(b.text) === title) return;
      if (/lectura de \d+ minutos?/i.test(b.text)) {
        notes.push(`Omití la línea del evento «${b.text.slice(0, 80)}${b.text.length > 80 ? "…" : ""}»: la web calcula sola los minutos de lectura.`);
        return;
      }
      if (!excerpt && b.text.length > 0 && b.text.length <= 400 && kept.length === 0) {
        excerpt = oneLine(b.text);
        return;
      }
    }
    kept.push(b);
  });
  if (excerpt) fields.copete = field(excerpt);

  const parse: TemplateParse = {
    isTemplate: true,
    kind: "articulo",
    fields,
    repeated: { enlace: links, imagen: [] },
    warnings: [],
    head: [],
    tail: [],
  };
  return { parse, body: kept, images, carta, notes };
}
