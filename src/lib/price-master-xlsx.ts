// Arma el Excel (.xlsx) con la tabla maestra de precios, sin librerías extra: un .xlsx es un ZIP con
// unos pocos archivos XML, y JSZip (que el proyecto ya usa) hace el ZIP.

import JSZip from "jszip";
import { priceCells, type PriceRow } from "@/lib/price-master";

type Cell = string | number | null;

const HEADERS = [
  "Sección",
  "Grupo",
  "Producto",
  "Tipo",
  "Estado",
  "Precio actual (USD)",
  "Descuento propio (%)",
  "Precio con descuento (USD)",
  "Promo del calendario (%)",
  "Nombre de la promo",
  "Precio con promo (USD)",
  "Gift card (%)",
  "Precio con gift card (USD)",
  "Amazon Kindle",
  "Amazon papel",
  "Link",
];

const WIDTHS = [18, 18, 44, 14, 12, 18, 18, 22, 20, 22, 20, 14, 22, 16, 16, 52];
/** Columnas que llevan formato de precio (con dos decimales). */
const PRICE_COLUMNS = new Set([5, 7, 10, 12]);

/** Letra de la columna: 0 → A, 1 → B… */
function columnLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

function escapeXml(value: string): string {
  // Se sacan los caracteres de control, que Excel no acepta dentro del XML.
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function cellXml(value: Cell, col: number, rowNumber: number, header: boolean): string {
  const ref = `${columnLetter(col)}${rowNumber}`;
  if (value === null || value === "") return header ? `<c r="${ref}" s="1"/>` : "";
  if (typeof value === "number") {
    const style = PRICE_COLUMNS.has(col) ? ' s="2"' : "";
    return `<c r="${ref}"${style}><v>${value}</v></c>`;
  }
  const style = header ? ' s="1"' : "";
  return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

function rowType(row: PriceRow): string {
  if (row.kind === "reading") return "Lectura";
  if (row.kind === "plan") return row.interval ? `Membresía (${row.interval})` : "Membresía";
  if (row.isCollection) return "Colección";
  if (row.isDesign) return "Diseño";
  return "Producto";
}

function toCells(row: PriceRow, giftPct: number, origin: string): Cell[] {
  const cells = priceCells(row, row.priceUsd, giftPct);
  return [
    row.section,
    row.group,
    row.title,
    rowType(row),
    row.kind === "product" || row.kind === "reading" ? (row.published ? "Publicado" : "Borrador") : "",
    cells.list,
    row.campaignEligible && row.discountPct > 0 ? row.discountPct : null,
    cells.withDiscount,
    row.campaignEligible && row.promoPct > 0 ? row.promoPct : null,
    row.campaignEligible && row.promoPct > 0 ? row.promoName : null,
    cells.withPromo,
    row.giftEligible && giftPct > 0 ? giftPct : null,
    cells.withGift,
    row.amazonKindle,
    row.amazonPaperback,
    `${origin}${row.path}`,
  ];
}

export async function buildPriceXlsx(rows: PriceRow[], giftPct: number, origin: string): Promise<Uint8Array> {
  const data: Cell[][] = [HEADERS, ...rows.map((row) => toCells(row, giftPct, origin))];

  const sheetRows = data
    .map((cells, rowIndex) => {
      const rowNumber = rowIndex + 1;
      const inner = cells.map((value, col) => cellXml(value, col, rowNumber, rowIndex === 0)).join("");
      return `<row r="${rowNumber}"${rowIndex === 0 ? ' ht="30" customHeight="1"' : ""}>${inner}</row>`;
    })
    .join("");

  const lastCol = columnLetter(HEADERS.length - 1);
  const cols = WIDTHS.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const sheet =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${cols}</cols><sheetData>${sheetRows}</sheetData>` +
    `<autoFilter ref="A1:${lastCol}${data.length}"/></worksheet>`;

  const styles =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>` +
    `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FF3A2A5C"/><bgColor indexed="64"/></patternFill></fill></fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
    `<xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      `</Types>`
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`
  );
  zip.file(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets><sheet name="Precios" sheetId="1" r:id="rId1"/></sheets></workbook>`
  );
  zip.file(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`
  );
  zip.file("xl/styles.xml", styles);
  zip.file("xl/worksheets/sheet1.xml", sheet);

  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
