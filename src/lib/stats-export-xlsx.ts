// Arma un Excel (.xlsx) con VARIAS hojas, sin librerías extra: un .xlsx es un ZIP con unos pocos archivos XML,
// y JSZip (que el proyecto ya usa) hace el ZIP. Es el mismo método del Excel de precios, pero con más de una hoja.

import JSZip from "jszip";

export type Cell = string | number | null;

export type SheetSpec = {
  /** Nombre de la pestaña (máximo 31 caracteres; se limpian los símbolos que Excel no acepta). */
  name: string;
  headers: string[];
  /** Ancho de cada columna, en caracteres. */
  widths: number[];
  rows: Cell[][];
  /** Posiciones (0 = primera columna) de las columnas que son porcentajes guardados como fracción (0,25 = 25 %). */
  percentCols?: number[];
};

/** Letra de la columna: 0 → A, 25 → Z, 26 → AA… */
function columnLetter(index: number): string {
  let n = index;
  let letters = "";
  do {
    letters = String.fromCharCode(65 + (n % 26)) + letters;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return letters;
}

function escapeXml(value: string): string {
  // Se sacan los caracteres de control, que Excel no acepta dentro del XML.
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function sheetTabName(raw: string, used: Set<string>): string {
  const base = raw.replace(/[\\/?*[\]:]/g, "-").trim().slice(0, 31) || "Hoja";
  let name = base;
  let n = 2;
  while (used.has(name.toLowerCase())) {
    const suffix = ` ${n}`;
    name = base.slice(0, 31 - suffix.length) + suffix;
    n += 1;
  }
  used.add(name.toLowerCase());
  return name;
}

// Estilos: 0 normal · 1 encabezado · 2 entero con miles · 3 decimales · 4 porcentaje
function cellXml(value: Cell, col: number, rowNumber: number, header: boolean, percent: boolean): string {
  const ref = `${columnLetter(col)}${rowNumber}`;
  if (value === null || value === "") return header ? `<c r="${ref}" s="1"/>` : "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    const style = percent ? 4 : Number.isInteger(value) ? 2 : 3;
    return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
  }
  const style = header ? ' s="1"' : "";
  return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

function sheetXml(sheet: SheetSpec, selected: boolean): string {
  const percent = new Set(sheet.percentCols ?? []);
  const all: Cell[][] = [sheet.headers, ...sheet.rows];
  const body = all
    .map((cells, rowIndex) => {
      const rowNumber = rowIndex + 1;
      const inner = cells.map((value, col) => cellXml(value, col, rowNumber, rowIndex === 0, rowIndex > 0 && percent.has(col))).join("");
      return `<row r="${rowNumber}"${rowIndex === 0 ? ' ht="42" customHeight="1"' : ""}>${inner}</row>`;
    })
    .join("");
  const lastCol = columnLetter(Math.max(0, sheet.headers.length - 1));
  const cols = sheet.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView${selected ? ' tabSelected="1"' : ""} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${cols}</cols><sheetData>${body}</sheetData>` +
    `<autoFilter ref="A1:${lastCol}${all.length}"/></worksheet>`
  );
}

const STYLES =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>` +
  `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FF3A2A5C"/><bgColor indexed="64"/></patternFill></fill></fills>` +
  `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
  `<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>` +
  `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/** Devuelve los bytes del .xlsx con una pestaña por cada hoja, en el orden recibido. */
export async function buildStatsXlsx(sheets: SheetSpec[]): Promise<Uint8Array> {
  const used = new Set<string>();
  const names = sheets.map((s) => sheetTabName(s.name, used));

  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      sheets
        .map(
          (_, i) =>
            `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
        )
        .join("") +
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
      `<sheets>${names.map((n, i) => `<sheet name="${escapeXml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`
  );
  zip.file(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      sheets
        .map(
          (_, i) =>
            `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
        )
        .join("") +
      `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`
  );
  zip.file("xl/styles.xml", STYLES);
  sheets.forEach((sheet, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheet, i === 0)));

  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
