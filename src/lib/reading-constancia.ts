// Constancia de entrega en PDF: la genera la web con los datos del pedido, lista para descargar desde
// el panel y adjuntar al correo con la lectura. Usa pdf-lib (sin servicios externos).

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ReadingOrder } from "@prisma/client";
import {
  READING_DELIVERY_MAX_BUSINESS_DAYS,
  READING_DELIVERY_MIN_BUSINESS_DAYS,
  READING_DELIVERY_WINDOW,
  addBusinessDays,
  formatArgentinaDateTime,
  formatArs,
  formatBirthDate,
  formatUsd,
  getBirthTimeLabel,
} from "./lecturas";
import { CONTACT_EMAIL } from "./site";

const NAVY = rgb(0x1b / 255, 0x2a / 255, 0x4a / 255);
const GOLD = rgb(0xc9 / 255, 0x8e / 255, 0x1f / 255);
const CREAM = rgb(0xf6 / 255, 0xef / 255, 0xe4 / 255);
const LINE = rgb(0xc5 / 255, 0xc3 / 255, 0xc2 / 255);
const GRAY = rgb(0.38, 0.38, 0.38);

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;
const LABEL_W = 168;

function dateOnly(date: Date): string {
  return date.toLocaleDateString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

type Fonts = { regular: PDFFont; bold: PDFFont; italic: PDFFont; serifBold: PDFFont; serifItalic: PDFFont };

// Los PDF estándar solo admiten letras latinas básicas: lo demás se reemplaza por «?» para no romper el archivo.
function safe(text: string, font: PDFFont): string {
  const allowed = new Set(font.getCharacterSet());
  let out = "";
  for (const ch of text.replace(/[\r\n\t]+/g, " ")) {
    const code = ch.codePointAt(0) ?? 63;
    out += allowed.has(code) ? ch : "?";
  }
  return out;
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = safe(text, font).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(test, size) <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

export type ConstanciaInput = {
  order: ReadingOrder;
  serviceName: string;
  /** Momento que figura como fecha de envío (si el pedido ya está entregado, su fecha de entrega). */
  sentAt: Date;
};

export async function buildConstanciaPdf({ order, serviceName, sentAt }: ConstanciaInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Constancia de entrega · Zodiac Noir");
  pdf.setAuthor("Zodiac Noir");
  const fonts: Fonts = {
    regular: await pdf.embedFont(StandardFonts.TimesRoman),
    bold: await pdf.embedFont(StandardFonts.TimesRomanBold),
    italic: await pdf.embedFont(StandardFonts.TimesRomanItalic),
    serifBold: await pdf.embedFont(StandardFonts.TimesRomanBold),
    serifItalic: await pdf.embedFont(StandardFonts.TimesRomanItalic),
  };

  let page: PDFPage = pdf.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  const newPage = () => {
    page = pdf.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN;
  };
  const ensure = (needed: number) => {
    if (y - needed < MARGIN + 30) newPage();
  };

  // --- Encabezado con el monograma ZN ---
  const cx = PAGE_W / 2;
  const cy = y - 34;
  page.drawCircle({ x: cx, y: cy, size: 34, color: CREAM, borderColor: LINE, borderWidth: 0.8 });
  page.drawCircle({ x: cx, y: cy, size: 29, borderColor: LINE, borderWidth: 0.5 });
  const zn = "ZN";
  page.drawText(zn, { x: cx - fonts.regular.widthOfTextAtSize(zn, 26) / 2, y: cy - 9, size: 26, font: fonts.regular, color: NAVY });
  page.drawCircle({ x: cx, y: cy + 21, size: 3.2, color: GOLD });
  page.drawCircle({ x: cx + 1.6, y: cy + 21.8, size: 2.6, color: CREAM });
  y = cy - 34 - 20;

  const centered = (text: string, font: PDFFont, size: number, color = NAVY, gap = 0) => {
    const t = safe(text, font);
    page.drawText(t, { x: cx - font.widthOfTextAtSize(t, size) / 2, y, size, font, color });
    y -= size + gap;
  };
  centered("Z O D I A C   N O I R", fonts.serifBold, 11, GOLD, 12);
  centered("Constancia de entrega", fonts.serifBold, 22, NAVY, 8);
  centered("EL CIELO COMO ESPEJO", fonts.serifItalic, 9, GOLD, 10);

  const intro = wrap(
    "Este documento deja constancia de los datos de su pedido y de las fechas de recepción, pago y entrega de su lectura. Le sugerimos conservarlo junto con las condiciones del servicio de lecturas.",
    fonts.regular,
    10.5,
    CONTENT_W
  );
  for (const line of intro) {
    page.drawText(line, { x: MARGIN, y, size: 10.5, font: fonts.regular, color: NAVY });
    y -= 14;
  }
  y -= 4;

  // --- Piezas de la planilla ---
  const section = (n: number, title: string) => {
    ensure(90);
    y -= 16;
    page.drawText(safe(`${n}. ${title}`, fonts.serifBold), { x: MARGIN, y, size: 13, font: fonts.serifBold, color: NAVY });
    y -= 5;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + CONTENT_W, y }, thickness: 1.2, color: GOLD });
    y -= 4;
  };

  const row = (label: string, value: string) => {
    const valueLines = wrap(value || "—", fonts.regular, 10.5, CONTENT_W - LABEL_W - 16);
    const labelLines = wrap(label, fonts.bold, 9.5, LABEL_W - 16);
    const lines = Math.max(valueLines.length, labelLines.length);
    const h = lines * 12.5 + 9;
    ensure(h);
    page.drawRectangle({ x: MARGIN, y: y - h, width: LABEL_W, height: h, color: CREAM, borderColor: LINE, borderWidth: 0.6 });
    page.drawRectangle({ x: MARGIN + LABEL_W, y: y - h, width: CONTENT_W - LABEL_W, height: h, borderColor: LINE, borderWidth: 0.6 });
    labelLines.forEach((l, i) => page.drawText(l, { x: MARGIN + 8, y: y - 13 - i * 12.5, size: 9.5, font: fonts.bold, color: NAVY }));
    valueLines.forEach((l, i) => page.drawText(l, { x: MARGIN + LABEL_W + 8, y: y - 13 - i * 12.5, size: 10.5, font: fonts.regular, color: NAVY }));
    y -= h;
  };

  // --- Datos calculados ---
  const paidBase = order.paidAt ?? order.createdAt;
  const estFrom = addBusinessDays(paidBase, READING_DELIVERY_MIN_BUSINESS_DAYS);
  const estTo = order.rescheduleOriginalBy ?? order.deliverBy ?? addBusinessDays(paidBase, READING_DELIVERY_MAX_BUSINESS_DAYS);
  const orderCode = `ZN-${order.id.slice(-8).toUpperCase()}`;
  const paymentTx = order.mercadoPagoPaymentId || order.paypalOrderId || "";
  const paymentLine =
    order.provider === "paypal"
      ? `${formatUsd(order.priceUsd)} con PayPal`
      : `${formatUsd(order.priceUsd)} (cobrado en pesos: ${formatArs(order.priceArs)}, cotización ${order.exchangeRate.toLocaleString("es-AR", { maximumFractionDigits: 2 })})`;

  section(1, "Datos de la solicitud");
  row("N.º de pedido", orderCode);
  row("Fecha de recepción de la solicitud", formatArgentinaDateTime(order.createdAt));

  section(2, "Datos del cliente");
  row("Nombre y apellido", order.name);
  row("Correo electrónico del destinatario", order.email);
  row("Datos de nacimiento", `${formatBirthDate(order.birthDate)} · ${getBirthTimeLabel(order.birthTimeMode, order.birthTime)} · ${order.birthPlace}`);
  if (order.partnerName) {
    row(
      "Segunda persona",
      `${order.partnerName} · ${order.partnerBirthDate ? formatBirthDate(order.partnerBirthDate) : "—"} · ${getBirthTimeLabel(order.partnerBirthTimeMode ?? "unknown", order.partnerBirthTime ?? null)} · ${order.partnerBirthPlace ?? "—"}`
    );
  }

  section(3, "Servicio y pago");
  row("Tipo de lectura realizada", serviceName);
  row("Importe cobrado", paymentLine);
  row("Medio de pago", order.provider === "paypal" ? "PayPal" : "Mercado Pago");
  row("N.º de transacción", paymentTx);
  row("Fecha de acreditación del pago", order.paidAt ? formatArgentinaDateTime(order.paidAt) : "—");

  section(4, "Plazos y entrega");
  row("Plazo de entrega comprometido", READING_DELIVERY_WINDOW);
  row("Fecha estimada de entrega (desde – hasta)", `${dateOnly(estFrom)} – ${dateOnly(estTo)}`);
  row("Fecha de envío de la lectura", formatArgentinaDateTime(sentAt));
  row("Correo desde el cual se envía", CONTACT_EMAIL);

  section(5, "Rectificación o reprogramación de fechas");
  if (order.rescheduleNewBy) {
    row("¿Se modificó la fecha de entrega?", "Sí, se extiende el plazo");
    row("Motivo", order.rescheduleReason || "—");
    row("Fecha de entrega original", order.rescheduleOriginalBy ? dateOnly(order.rescheduleOriginalBy) : "—");
    row("Nueva fecha estimada de entrega", dateOnly(order.rescheduleNewBy));
    row("Notificada al cliente el", order.rescheduleNotifiedAt ? formatArgentinaDateTime(order.rescheduleNotifiedAt) : "—");
  } else {
    row("¿Se modificó la fecha de entrega?", "No");
  }

  section(6, "Aceptación de las condiciones del servicio");
  if (order.termsVersion && order.termsAcceptedAt) {
    row("Condiciones aceptadas", `Versión ${order.termsVersion}`);
    row("Fecha y hora de aceptación", formatArgentinaDateTime(order.termsAcceptedAt));
    row("Firma electrónica (nombre escrito por el cliente)", order.termsSignedName || "—");
  } else {
    row("Condiciones aceptadas", "Sin registro (compra anterior a la incorporación de las condiciones).");
  }

  // --- Firmas ---
  ensure(110);
  y -= 36;
  const colW = (CONTENT_W - 40) / 2;
  const sigY = y;
  const leftX = MARGIN;
  const rightX = MARGIN + colW + 40;
  const drawSig = (x: number, script: string, caption: string[]) => {
    const t = safe(script, fonts.serifItalic);
    let size = 22;
    while (size > 11 && fonts.serifItalic.widthOfTextAtSize(t, size) > colW) size -= 1;
    page.drawText(t, { x: x + (colW - fonts.serifItalic.widthOfTextAtSize(t, size)) / 2, y: sigY, size, font: fonts.serifItalic, color: NAVY });
    page.drawLine({ start: { x, y: sigY - 6 }, end: { x: x + colW, y: sigY - 6 }, thickness: 0.8, color: NAVY });
    caption.forEach((c, i) => {
      const line = safe(c, fonts.regular);
      const w = fonts.regular.widthOfTextAtSize(line, 8.5);
      page.drawText(line, { x: x + (colW - w) / 2, y: sigY - 19 - i * 11, size: 8.5, font: fonts.regular, color: GRAY });
    });
  };
  drawSig(leftX, "Zodiac Noir", ["Zodiac Noir", "astrología humanista arquetípica y arteterapia"]);
  drawSig(rightX, order.termsSignedName || order.name, [
    "Firma del cliente",
    order.termsAcceptedAt ? `Aceptado el ${dateOnly(order.termsAcceptedAt)}` : "",
  ].filter(Boolean));
  y = sigY - 52;

  // --- Pie ---
  ensure(50);
  const foot = wrap(
    `Los días hábiles son de lunes a viernes, excluidos feriados nacionales de la República Argentina. Consultas o reclamos únicamente por correo a ${CONTACT_EMAIL}, con el asunto indicado en las condiciones del servicio.`,
    fonts.italic,
    8.5,
    CONTENT_W
  );
  for (const line of foot) {
    page.drawText(line, { x: MARGIN, y, size: 8.5, font: fonts.italic, color: GRAY });
    y -= 11;
  }
  y -= 6;
  const site = "Zodiac Noir · zodiacnoirweb.com";
  page.drawText(site, { x: cx - fonts.bold.widthOfTextAtSize(site, 9) / 2, y, size: 9, font: fonts.bold, color: GOLD });

  return pdf.save();
}
