// Muestra gratis de un producto: textos de los correos y utilidades compartidas.
// Los correos usan el mismo diseño que el newsletter (encabezado de marca y enlace de baja).

import { buildNewsletterHtml, getSiteUrl, oneClickUnsubscribeUrl, textToEmailHtml, textToPlain, unsubscribeUrl } from "@/lib/newsletter";
import { CONTACT_EMAIL } from "@/lib/site";

/** Origen con el que quedan guardadas en la lista del newsletter las personas que piden una muestra. */
export const SAMPLE_SOURCE = "muestra-producto";

/** Días que pasan entre el envío de la muestra y el correo que pregunta qué te pareció. */
export const FOLLOW_UP_DAYS = 2;

/**
 * Nombre de la persona, ya limpio. Solo acepta letras (con tildes, ñ…), espacios, apóstrofes, guiones y puntos,
 * entre 2 y 60 caracteres. Todo lo demás (números, @, símbolos, direcciones web, saltos de línea) se rechaza:
 * el nombre se escribe en el correo que recibe la persona, así que no puede usarse para colar enlaces ni textos ajenos.
 * Devuelve "" si el nombre no sirve.
 */
export function cleanPersonName(value: unknown): string {
  if (typeof value !== "string") return "";
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length < 2 || clean.length > 60) return "";
  if (!/^\p{L}[\p{L}\p{M} '’.\-]*$/u.test(clean)) return "";
  if (/(https?|www)/i.test(clean) || /\.[a-z]{2,}/i.test(clean)) return "";
  return clean;
}

/** Los correos de muestra usan la tipografía de la marca (Arial) en todo el diseño. */
function arial(html: string): string {
  return html.replace(/Georgia,'Times New Roman',serif/g, "Arial,Helvetica,sans-serif");
}

/** Saludo con el nombre que la persona escribió (si no hay nombre, un saludo simple). */
function greeting(name?: string | null): string {
  const clean = (name ?? "").trim();
  return clean ? `Hola ${clean},` : "Hola,";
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

export function productPageUrl(slug: string): string {
  return `${getSiteUrl()}/tienda/${encodeURIComponent(slug)}`;
}

export type SampleEmail = { subject: string; html: string; text: string; headers: Record<string, string> };

function headersFor(token: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${oneClickUnsubscribeUrl(token)}>, <${unsubscribeUrl(token)}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

/** Correo con la muestra gratis (se envía al instante). */
export function buildSampleEmail(opts: { name?: string | null; productTitle: string; productSlug: string; sampleUrl: string; token: string }): SampleEmail {
  const { name, productTitle, productSlug, sampleUrl, token } = opts;
  const productUrl = productPageUrl(productSlug);

  const intro = `${greeting(name)}\n\nAquí tienes la muestra gratis de «${productTitle}», como la pediste. Es un adelanto para que veas cómo es el material por dentro, sin compromiso.`;
  const outroA = `Léela con calma. En Zodiac Noir miramos la astrología con un enfoque humanista y arquetípico, y la acompañamos con arteterapia: la idea es que te conozcas mejor y vivas con más claridad y plenitud.\n\nSi después de verla quieres el material completo, lo encuentras en la tienda:`;
  const outroB = `También te sumamos al boletín semanal de Zodiac Noir, con los tránsitos del cielo y cómo acompañarlos. Puedes darte de baja cuando quieras desde el enlace al final de este correo.\n\nUn abrazo,\nZodiac Noir`;

  const html = buildNewsletterHtml(
    textToEmailHtml(intro) +
      buttonHtml(sampleUrl, "Abrir mi muestra (PDF)") +
      fallbackLinkHtml(sampleUrl) +
      textToEmailHtml(outroA) +
      buttonHtml(productUrl, "Ver el producto en la tienda") +
      textToEmailHtml(outroB),
    token
  );
  return {
    subject: `Zodiac Noir | Tu muestra gratis de ${productTitle}`,
    html: arial(html),
    text: textToPlain(`${intro}\n\n${sampleUrl}\n\n${outroA}\n${productUrl}\n\n${outroB}`, token),
    headers: headersFor(token),
  };
}

/** Correo de seguimiento (2 días después): pregunta qué te pareció la muestra y pide feedback. */
export function buildFollowUpEmail(opts: { name?: string | null; productTitle: string; productSlug: string; token: string }): SampleEmail {
  const { name, productTitle, productSlug, token } = opts;
  const productUrl = productPageUrl(productSlug);

  const intro = `${greeting(name)}\n\nHace un par de días te enviamos la muestra de «${productTitle}». ¿Pudiste mirarla? ¿Qué te pareció?`;
  const body = `Una muestra es solo una puerta. Lo que buscamos con cada material de Zodiac Noir es algo más hondo que informarte: ofrecerte un espejo. Desde una mirada humanista y junguiana, la astrología no te dice quién deberías ser; te ayuda a reconocer los arquetipos que ya te habitan, para que puedas vivirte con más conciencia, con menos peso y con más sentido. Y con la arteterapia, esa comprensión baja del papel a las manos: escribir, dibujar, crear.\n\nPor eso nos importa lo que pasó en ti al leer la muestra: ¿algo resonó, algo te incomodó, algo te hizo una pregunta?\n\nSi sentiste que este material puede acompañarte, aquí está completo:`;
  const ask = `Y si todavía no lo elegiste, nos encantaría saber qué te detuvo. Puede ser cualquier cosa: el precio, el formato, una duda, o que no era lo que buscabas. No hace falta escribir mucho, con una línea nos sirve. Responde directamente este correo: lo leemos nosotros.\n\nTodo lo que nos cuentes nos ayuda a crear mejor material y a acompañar los tránsitos del cielo con astrología humanista, arquetípica y arteterapia.\n\nGracias por estar,\nZodiac Noir`;

  const html = buildNewsletterHtml(
    textToEmailHtml(intro) + textToEmailHtml(body) + buttonHtml(productUrl, "Ver el material completo") + textToEmailHtml(ask),
    token
  );
  return {
    subject: `Zodiac Noir | ¿Qué te pareció la muestra de ${productTitle}?`,
    html: arial(html),
    text: textToPlain(`${intro}\n\n${body}\n${productUrl}\n\n${ask}`, token),
    headers: headersFor(token),
  };
}

export function sampleFromAddress(): string {
  return process.env.NEWSLETTER_FROM || "Zodiac Noir <onboarding@resend.dev>";
}

export const SAMPLE_REPLY_TO = CONTACT_EMAIL;

/** Mensajes en español para cada motivo por el que un correo no es válido. */
export const EMAIL_ERROR_TEXT: Record<string, string> = {
  EmailInvalido: "Revisa tu correo: no parece estar bien escrito.",
  EmailTemporal: "Ese correo es descartable. Usa uno personal para recibir la muestra.",
  EmailTypo: "Parece que hay un error de tipeo en el dominio de tu correo. Revísalo, por favor.",
  EmailDominioInexistente: "No pudimos verificar ese dominio de correo. Revísalo, por favor.",
};
