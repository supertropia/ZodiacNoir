// Regalos gratis (captadores de correo): textos del correo y utilidades compartidas.
// El correo usa el mismo diseño que el newsletter y la tipografía de la marca (Arial).

import { buildNewsletterHtml, getSiteUrl, oneClickUnsubscribeUrl, textToEmailHtml, textToPlain, unsubscribeUrl } from "@/lib/newsletter";

/** Origen con el que quedan guardadas en la lista del newsletter las personas que piden un regalo. */
export const GIFT_SOURCE = "regalo";

export const GIFT_PATH_PREFIX = "/regalo/";

export function giftPath(slug: string): string {
  return `${GIFT_PATH_PREFIX}${slug}`;
}

export function giftPageUrl(slug: string): string {
  return `${getSiteUrl()}${giftPath(slug)}`;
}

/** Dirección del regalo: solo minúsculas, números y guiones. */
export function isValidGiftSlug(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && value.length >= 3 && value.length <= 80;
}

function arial(html: string): string {
  return html.replace(/Georgia,'Times New Roman',serif/g, "Arial,Helvetica,sans-serif");
}

function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buttonHtml(url: string, label: string): string {
  return `<p style="margin:8px 0 22px;text-align:center"><a href="${esc(url)}" style="display:inline-block;background:#2B2140;color:#E8D5A0;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;padding:14px 28px;border-radius:999px">${esc(label)}</a></p>`;
}

/** «Si el botón no abre…» con la dirección partida en varias líneas, para que una dirección larga nunca ensanche el correo en el celular. */
function fallbackLinkHtml(url: string): string {
  const safe = esc(url);
  return `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#2B2140;word-break:break-all;overflow-wrap:anywhere">Si el botón no abre, copia este enlace en tu navegador:<br><a href="${safe}" style="color:#8A733B;text-decoration:underline">${safe}</a></p>`;
}

export type GiftEmail = { subject: string; html: string; text: string; headers: Record<string, string> };

/** Correo con el regalo (se envía al instante). */
export function buildGiftEmail(opts: { name?: string | null; title: string; fileUrl: string; token: string }): GiftEmail {
  const { name, title, fileUrl, token } = opts;
  const clean = (name ?? "").trim();
  const greeting = clean ? `Hola ${clean},` : "Hola,";

  const intro = `${greeting}\n\nAquí tienes tu regalo de Zodiac Noir: «${title}». Gracias por pedirlo.`;
  const outro = `Léelo con calma y, si algo te resuena, tómate un momento para escribirlo o dibujarlo. En Zodiac Noir miramos la astrología con un enfoque humanista y arquetípico, y la acompañamos con arteterapia: la idea es que te conozcas mejor y vivas con más claridad y plenitud.\n\nTambién te sumamos al boletín semanal de Zodiac Noir, con los tránsitos del cielo y cómo acompañarlos. Puedes darte de baja cuando quieras desde el enlace al final de este correo.\n\nUn abrazo,\nZodiac Noir`;

  const html = buildNewsletterHtml(
    textToEmailHtml(intro) + buttonHtml(fileUrl, "Descargar mi regalo (PDF)") + fallbackLinkHtml(fileUrl) + textToEmailHtml(outro),
    token
  );
  return {
    subject: `Zodiac Noir | Tu regalo: ${title}`,
    html: arial(html),
    text: textToPlain(`${intro}\n\n${fileUrl}\n\n${outro}`, token),
    headers: {
      "List-Unsubscribe": `<${oneClickUnsubscribeUrl(token)}>, <${unsubscribeUrl(token)}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}
