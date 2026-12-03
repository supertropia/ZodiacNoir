// Correo de bienvenida del newsletter de Zodiac Noir: el que recibe cada persona al suscribirse.
// Usa la paleta Cálida (crema, azul tinta, terracota y mostaza) y lleva el nombre de la persona en el saludo.
// Si la persona pidió el adelanto de su signo, el regalo aparece dentro del mismo correo.

import { CONTACT_EMAIL } from "@/lib/site";
import { getSiteUrl, unsubscribeUrl } from "@/lib/newsletter";
import { normalizeName } from "@/lib/name-validation";

const YOUTUBE_URL = "https://www.youtube.com/@AstrologiaZodiacNoir";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Limpia el nombre que escribió la persona al suscribirse. Devuelve null si está vacío o no parece un nombre
 * (así nunca se guarda ni se envía algo raro). Si lo escribió todo en minúsculas o todo en mayúsculas,
 * lo deja con la primera letra de cada palabra en mayúscula.
 */
export function cleanSubscriberName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = normalizeName(raw);
  if (name.length < 2 || name.length > 60) return null;
  if (!/^\p{L}[\p{L}\p{M}'’.\- ]*$/u.test(name)) return null;
  if (/[.'’-]{2,}/.test(name)) return null;

  if (name === name.toLowerCase() || name === name.toUpperCase()) {
    return name
      .toLowerCase()
      .split(" ")
      .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : word))
      .join(" ");
  }
  return name;
}

export type WelcomeEmail = { subject: string; html: string; text: string };

/** Arma el correo de bienvenida (asunto, HTML y versión en texto plano). */
export function buildWelcomeEmail(opts: {
  name?: string | null;
  token: string;
  gift?: { signName: string; url: string } | null;
}): WelcomeEmail {
  const site = getSiteUrl();
  const name = opts.name ? opts.name.trim() : "";
  const gift = opts.gift ?? null;
  const baja = unsubscribeUrl(opts.token);
  // Banner: se sube desde el panel (Newsletter → Imágenes y PDF), carpeta 2026-12-03-bienvenida.
  const bannerUrl = `${site}/emails/img/2026-12-03-bienvenida/2026-12-03-01-banner-bienvenida.jpg`;

  const subject = gift ? `Tu adelanto de ${gift.signName} y tu bienvenida a Zodiac Noir` : "Qué bueno tenerte aquí";

  const greeting = name ? `Bienvenida, ${escapeHtml(name)} ` : "Bienvenida ";
  const heart = `<span style="color:#D9694A;font-size:20px;vertical-align:middle">&#9829;</span>`;

  const giftBlock = gift
    ? `
        <!-- Regalo: adelanto del signo -->
        <tr><td style="padding:6px 32px 18px;font-family:Arial,Helvetica,sans-serif">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3DDB0;border-radius:16px">
            <tr><td style="padding:28px 26px 10px;font-size:12px;letter-spacing:2px;font-weight:bold;color:#6B4300">TU REGALO DE BIENVENIDA</td></tr>
            <tr><td style="padding:0 26px;font-size:17px;line-height:1.85;color:#1B2A4A">
              <p style="margin:0 0 18px">Aquí tienes el adelanto de <strong>${escapeHtml(gift.signName)}</strong> de la Guía Astrológica 2027, como te prometí.</p>
              <p style="margin:0 0 8px">Son las primeras páginas, para que la sientas y veas si te acompaña.</p>
            </td></tr>
            <tr><td align="center" style="padding:18px 26px 14px">
              <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                <td align="center" style="background:#D9694A;border-radius:999px">
                  <a href="${escapeHtml(gift.url)}" style="display:inline-block;padding:15px 30px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;letter-spacing:1px;color:#101A33;text-decoration:none;text-transform:uppercase">Descargar mi adelanto</a>
                </td>
              </tr></table>
            </td></tr>
            <tr><td style="padding:0 26px 28px;font-size:14px;line-height:1.8;color:#1B2A4A;text-align:center">
              La guía completa tiene 311 páginas, con el año explicado signo por signo y mes a mes:<br>
              <a href="${site}/tienda" style="color:#1B2A4A;text-decoration:underline">${site.replace(/^https?:\/\//, "")}/tienda</a>
            </td></tr>
          </table>
        </td></tr>`
    : "";

  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>Bienvenida a Zodiac Noir</title>
</head>
<body style="margin:0;padding:0;background:#F6EFE4;-webkit-text-size-adjust:100%">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F6EFE4;font-size:1px;line-height:1px">
    El cielo de la semana, dinámicas y rituales para conocerte mejor. Y una pregunta para ti.
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6EFE4;padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFBF3;border-radius:20px;overflow:hidden;border:1px solid #E6D9C3">

        <tr><td style="background:#1B2A4A;padding:30px 24px 26px;text-align:center">
          <a href="${site}" style="font-family:Arial,Helvetica,sans-serif;font-size:22px;font-weight:bold;letter-spacing:7px;color:#F6EFE4;text-decoration:none">ZODIAC <span style="color:#E5A93C">NOIR</span></a>
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:3px;color:#E5A93C;margin-top:10px">EL CIELO COMO ESPEJO</div>
        </td></tr>

        <tr><td style="padding:0;line-height:0;font-size:0;background:#1B2A4A">
          <img src="${bannerUrl}" width="600" alt="Una secuencia de eclipse solar sobre las montañas al atardecer" style="display:block;width:100%;max-width:600px;height:auto;border:0">
        </td></tr>

        <tr><td style="padding:44px 32px 8px;font-family:Arial,Helvetica,sans-serif;text-align:center">
          <h1 style="margin:0;font-size:34px;line-height:1.15;color:#1B2A4A;font-weight:bold">${greeting}${heart}</h1>
          <div style="width:56px;height:3px;background:#E5A93C;margin:20px auto 0;border-radius:2px"></div>
        </td></tr>

        <tr><td style="padding:28px 32px 4px;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.85;color:#1B2A4A">
          <p style="margin:0 0 24px">¡Qué alegría que estés aquí!</p>
          <p style="margin:0 0 24px">Detrás de cada persona que se suma a este newsletter hay alguien que sintió curiosidad por mirarse un poco más hondo.</p>
          <p style="margin:0 0 24px">A mí eso me emociona muchísimo, y quería que lo supieras desde el primer correo.</p>
        </td></tr>
${giftBlock}
        <tr><td style="padding:18px 32px 0;font-family:Arial,Helvetica,sans-serif">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6EFE4;border-radius:16px">
            <tr><td style="padding:30px 26px 14px;font-size:12px;letter-spacing:2px;font-weight:bold;color:#B5532F">TE CUENTO CÓMO MIRO LA ASTROLOGÍA</td></tr>
            <tr><td style="padding:0 26px;font-size:17px;line-height:1.85;color:#1B2A4A">
              <p style="margin:0 0 20px">No me interesa decirte lo que te va a pasar.</p>
              <p style="margin:0 0 20px">Me interesa acompañarte a entender quién eres, qué te mueve y qué te está pidiendo esta etapa de tu vida.</p>
              <p style="margin:0 0 20px">Es una astrología profunda, con mirada junguiana, humanista y arquetípica, que acompaño con mitos y arteterapia.</p>
              <p style="margin:0 0 8px">Para mí, el cielo es sobre todo un espejo.</p>
            </td></tr>
            <tr><td align="center" style="padding:20px 26px 34px">
              <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                <td align="center" style="background:#D9694A;border-radius:999px">
                  <a href="${site}/sobre-nosotros" style="display:inline-block;padding:15px 30px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;letter-spacing:1px;color:#101A33;text-decoration:none;text-transform:uppercase">Te cuento sobre mí</a>
                </td>
              </tr></table>
            </td></tr>
          </table>
        </td></tr>

        <tr><td style="padding:44px 32px 6px;font-family:Arial,Helvetica,sans-serif">
          <h2 style="margin:0 0 26px;font-size:22px;line-height:1.3;color:#1B2A4A">Esto es lo que vas a recibir</h2>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="border-left:4px solid #E5A93C;padding:2px 0 2px 18px;font-size:16px;line-height:1.85;color:#1B2A4A">
              <div style="font-size:12px;letter-spacing:2px;font-weight:bold;color:#B5532F;margin-bottom:8px">CADA VIERNES</div>
              El cielo de la semana: las lunaciones, los eclipses y los tránsitos que de verdad importan.<br><br>
              Contados con palabras simples y sin dramatismo.
            </td></tr>
            <tr><td style="height:30px;line-height:30px;font-size:0">&nbsp;</td></tr>
            <tr><td style="border-left:4px solid #D9694A;padding:2px 0 2px 18px;font-size:16px;line-height:1.85;color:#1B2A4A">
              <div style="font-size:12px;letter-spacing:2px;font-weight:bold;color:#B5532F;margin-bottom:8px">DURANTE LA SEMANA</div>
              Propuestas para vivirlo: dinámicas que unen astrología, mitos y arteterapia para conocerte mejor, y rituales sencillos para integrar las energías que trae el cielo.<br><br>
              No hace falta saber dibujar ni tener experiencia. Solo ganas de mirarte con cariño y curiosidad.
            </td></tr>
            <tr><td style="height:30px;line-height:30px;font-size:0">&nbsp;</td></tr>
            <tr><td style="border-left:4px solid #26396A;padding:2px 0 2px 18px;font-size:16px;line-height:1.85;color:#1B2A4A">
              <div style="font-size:12px;letter-spacing:2px;font-weight:bold;color:#B5532F;margin-bottom:8px">NOVEDADES Y TIPS</div>
              Lo nuevo de Zodiac Noir: anuncios, materiales, consejos y todo lo que vaya sumando para acompañarte.
            </td></tr>
          </table>
        </td></tr>

        <tr><td style="padding:44px 32px 0;font-family:Arial,Helvetica,sans-serif">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#1B2A4A;border-radius:16px">
            <tr><td style="padding:32px 28px 10px;font-size:12px;letter-spacing:2px;font-weight:bold;color:#E5A93C">UNA PREGUNTA PARA TI</td></tr>
            <tr><td style="padding:0 28px 22px;font-size:24px;line-height:1.3;font-weight:bold;color:#F6EFE4">¿Conoces tu carta natal?</td></tr>
            <tr><td style="padding:0 28px;font-size:16px;line-height:1.85;color:#D3D8E6">
              <p style="margin:0 0 20px">Una vez al mes comparto los tránsitos astrológicos en YouTube.</p>
              <p style="margin:0 0 20px">Si te gustaría acompañar esos videos pero todavía no tienes tu carta natal, te envío <strong style="color:#F6EFE4">gratis</strong> el dibujo de tu rueda astrológica para que la tengas a mano.</p>
              <p style="margin:0 0 20px">Es un regalo: se trata solo de la rueda de tu carta natal, sin interpretación.</p>
              <p style="margin:0 0 20px">Si te hace ilusión recibirla, cuéntame tu fecha, tu hora y tu ciudad de nacimiento, y yo me encargo del resto. Si no sabes la hora exacta, no pasa nada: cuéntame lo que sepas y buscamos la mejor forma de hacerlo.</p>
              <p style="margin:0 0 8px">Y si lo que buscas es una interpretación profunda y personalizada, con mucho gusto la hago. Puedes pedir tu carta natal o tu revolución solar desde el formulario de <a href="${site}/lecturas" style="color:#E5A93C;text-decoration:underline">${site.replace(/^https?:\/\//, "")}/lecturas</a>.</p>
            </td></tr>
            <tr><td style="padding:22px 28px 0;font-size:16px;line-height:1.85;color:#D3D8E6;text-align:center">
              Te invito a pasar por el canal y acompañarme en cada tránsito.
            </td></tr>
            <tr><td align="center" style="padding:16px 28px 34px">
              <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                <td align="center" style="border:2px solid #E5A93C;border-radius:999px">
                  <a href="${YOUTUBE_URL}" style="display:inline-block;padding:13px 26px;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;letter-spacing:1px;color:#E5A93C;text-decoration:none;text-transform:uppercase">Ver los videos en YouTube</a>
                </td>
              </tr></table>
            </td></tr>
          </table>
        </td></tr>

        <tr><td style="padding:46px 32px 6px;font-family:Arial,Helvetica,sans-serif">
          <h2 style="margin:0 0 26px;font-size:24px;line-height:1.3;color:#1B2A4A;text-align:center">Cuéntame de ti</h2>
          <p style="margin:0 0 24px;font-size:17px;line-height:1.85;color:#1B2A4A">Me gustaría que este fuera un lugar donde te sientas en casa, y no solo alguien que mira desde afuera.</p>
          <p style="margin:0 0 24px;font-size:17px;line-height:1.85;color:#1B2A4A">Cuando quieras, y solo si te nace, cuéntame un poco de ti: qué te acercó a la astrología, cómo llegaste a Zodiac Noir o qué te gustaría que exploremos en los próximos correos. Y si prefieres, escríbeme solo para saludar.</p>
          <p style="margin:0 0 28px;font-size:17px;line-height:1.85;color:#1B2A4A">No hay respuestas correctas ni apuro. Cada mensaje lo leo yo, con mucho cariño.</p>
          <table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr>
            <td align="center" style="background:#D9694A;border-radius:999px">
              <a href="mailto:${CONTACT_EMAIL}?subject=Hola%20desde%20el%20newsletter" style="display:inline-block;padding:15px 32px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;letter-spacing:1px;color:#101A33;text-decoration:none;text-transform:uppercase">Cuéntame de ti</a>
            </td>
          </tr></table>
        </td></tr>

        <tr><td style="padding:40px 32px 44px;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.85;color:#1B2A4A">
          <p style="margin:0 0 20px">Gracias por estar aquí.</p>
          <p style="margin:0 0 6px">Un abrazo grande,</p>
          <p style="margin:0;font-weight:bold;letter-spacing:2px;color:#1B2A4A">ZODIAC NOIR</p>
        </td></tr>

        <tr><td style="padding:24px 28px;background:#1B2A4A;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.8;color:#D3D8E6;text-align:center">
          Recibes este correo porque te suscribiste al newsletter de Zodiac Noir.<br>
          <a href="${baja}" style="color:#E5A93C;text-decoration:underline">Darme de baja</a><br>
          <a href="${site}" style="color:#D3D8E6">${site.replace(/^https?:\/\//, "")}</a> &middot; ${CONTACT_EMAIL}
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const giftText = gift
    ? `TU REGALO DE BIENVENIDA\nAquí tienes el adelanto de ${gift.signName} de la Guía Astrológica 2027, como te prometí. Son las primeras páginas, para que la sientas y veas si te acompaña.\nDescárgalo aquí: ${gift.url}\nLa guía completa tiene 311 páginas, con el año explicado signo por signo y mes a mes: ${site}/tienda\n\n`
    : "";

  const text = `${name ? `Bienvenida, ${name} ♥` : "Bienvenida ♥"}

¡Qué alegría que estés aquí!

Detrás de cada persona que se suma a este newsletter hay alguien que sintió curiosidad por mirarse un poco más hondo.

A mí eso me emociona muchísimo, y quería que lo supieras desde el primer correo.

${giftText}TE CUENTO CÓMO MIRO LA ASTROLOGÍA
No me interesa decirte lo que te va a pasar.
Me interesa acompañarte a entender quién eres, qué te mueve y qué te está pidiendo esta etapa de tu vida.
Es una astrología profunda, con mirada junguiana, humanista y arquetípica, que acompaño con mitos y arteterapia.
Para mí, el cielo es sobre todo un espejo.
Te cuento sobre mí: ${site}/sobre-nosotros

ESTO ES LO QUE VAS A RECIBIR
- Cada viernes: el cielo de la semana. Las lunaciones, los eclipses y los tránsitos que de verdad importan, contados con palabras simples y sin dramatismo.
- Durante la semana: propuestas para vivirlo. Dinámicas que unen astrología, mitos y arteterapia para conocerte mejor, y rituales sencillos para integrar las energías que trae el cielo. No hace falta saber dibujar ni tener experiencia. Solo ganas de mirarte con cariño y curiosidad.
- Novedades y tips: lo nuevo de Zodiac Noir, anuncios, materiales y consejos.

UNA PREGUNTA PARA TI: ¿CONOCES TU CARTA NATAL?
Una vez al mes comparto los tránsitos astrológicos en YouTube.
Si te gustaría acompañar esos videos pero todavía no tienes tu carta natal, te envío gratis el dibujo de tu rueda astrológica para que la tengas a mano. Es un regalo: se trata solo de la rueda de tu carta natal, sin interpretación.
Si te hace ilusión recibirla, cuéntame tu fecha, tu hora y tu ciudad de nacimiento, y yo me encargo del resto. Si no sabes la hora exacta, no pasa nada: cuéntame lo que sepas y buscamos la mejor forma de hacerlo.
Y si lo que buscas es una interpretación profunda y personalizada, con mucho gusto la hago. Puedes pedir tu carta natal o tu revolución solar desde el formulario: ${site}/lecturas
Te invito a pasar por el canal y acompañarme en cada tránsito: ${YOUTUBE_URL}

CUÉNTAME DE TI
Me gustaría que este fuera un lugar donde te sientas en casa, y no solo alguien que mira desde afuera.
Cuando quieras, y solo si te nace, cuéntame un poco de ti: qué te acercó a la astrología, cómo llegaste a Zodiac Noir o qué te gustaría que exploremos en los próximos correos. Y si prefieres, escríbeme solo para saludar.
No hay respuestas correctas ni apuro. Cada mensaje lo leo yo, con mucho cariño: ${CONTACT_EMAIL}

Gracias por estar aquí.
Un abrazo grande,
Zodiac Noir

—
Zodiac Noir · ${site}
Para darte de baja del newsletter: ${baja}`;

  return { subject, html, text };
}
