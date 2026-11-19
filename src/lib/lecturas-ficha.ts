// Ficha de un pedido de lectura: un texto ordenado, siempre con los mismos datos y en el mismo orden,
// pensado para copiarlo desde el panel y pasarlo al proyecto donde se redacta el informe.
// No toca la base de datos: solo arma el texto a partir del pedido.

import { formatBirthDate, getBirthTimeLabel, getFocusLabel, parseFocus, READING_FOCUS_OPTIONS } from "./lecturas";

export type SheetOrder = {
  name: string;
  email: string;
  birthDate: string;
  birthTime: string | null;
  birthTimeMode: string;
  birthPlace: string;
  focus: string;
  about: string | null;
  solarYear: number | null;
  solarPlace: string | null;
  partnerName: string | null;
  partnerBirthDate: string | null;
  partnerBirthTime: string | null;
  partnerBirthTimeMode: string | null;
  partnerBirthPlace: string | null;
};

function timeLine(mode: string, time: string | null): string {
  if (mode === "unknown" || !time) return "No la conoce (sin Ascendente ni casas)";
  return getBirthTimeLabel(mode, time);
}

export function buildReadingSheet(order: SheetOrder, serviceName: string): string {
  const lines: string[] = [];
  lines.push("FICHA DE LECTURA");
  lines.push(`Servicio: ${serviceName}`);
  lines.push(`Nombre: ${order.name}`);
  lines.push(`Correo: ${order.email}`);
  lines.push("Sistema de casas: Placidus");
  lines.push("");
  lines.push("NACIMIENTO");
  lines.push(`Fecha: ${order.birthDate} (${formatBirthDate(order.birthDate)})`);
  lines.push(`Hora: ${timeLine(order.birthTimeMode, order.birthTime)}`);
  lines.push(`Lugar: ${order.birthPlace}`);

  if (order.solarYear) {
    lines.push("");
    lines.push("AÑO A INTERPRETAR");
    lines.push(`Año: ${order.solarYear}`);
    if (order.solarPlace) lines.push(`Lugar el día del cumpleaños: ${order.solarPlace}`);
  }

  if (order.partnerName) {
    lines.push("");
    lines.push("SEGUNDA PERSONA");
    lines.push(`Nombre: ${order.partnerName}`);
    if (order.partnerBirthDate) lines.push(`Fecha: ${order.partnerBirthDate} (${formatBirthDate(order.partnerBirthDate)})`);
    lines.push(`Hora: ${timeLine(order.partnerBirthTimeMode ?? "unknown", order.partnerBirthTime)}`);
    if (order.partnerBirthPlace) lines.push(`Lugar: ${order.partnerBirthPlace}`);
  }

  lines.push("");
  lines.push("LO QUE LA TRAE A ESTA LECTURA");
  lines.push(order.about?.trim() ? order.about.trim() : "(No escribió nada)");

  lines.push("");
  lines.push("TEMAS QUE LE INTERESAN");
  const values = parseFocus(order.focus);
  if (values.length === 0) {
    lines.push("(No marcó ninguno: elegirlos a partir de su consulta)");
  } else {
    for (const value of values) {
      const known = READING_FOCUS_OPTIONS.find((o) => o.value === value);
      lines.push(`- ${known ? known.label : getFocusLabel(value)}`);
    }
  }

  return lines.join("\n");
}
