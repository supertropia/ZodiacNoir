// Avisos por correo a Zodiac Noir:
//   - "ya se publicó" un artículo o una página que estaba programada,
//   - alguien dejó su correo en la pantalla "Próximamente" (reserva o consulta).
// Nunca lanzan error: si Resend no está configurado o falla, el sitio sigue funcionando igual.

import { CONTACT_EMAIL } from "./site";
import { PAGE_TIME_ZONE } from "./page-visibility-shared";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const FROM = () => process.env.NEWSLETTER_FROM || "Zodiac Noir <onboarding@resend.dev>";

export function siteUrl(): string {
  return (process.env.NEXTAUTH_URL || "https://zodiacnoirweb.com").replace(/\/$/, "");
}

/** "martes 11 de noviembre de 2026" y "09:00", siempre en horario de Buenos Aires. */
function arDateAndTime(date: Date): { day: string; time: string } {
  const day = date.toLocaleDateString("es-AR", {
    timeZone: PAGE_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const time = date.toLocaleTimeString("es-AR", {
    timeZone: PAGE_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return { day, time };
}

/** "sent" = enviado · "skipped" = no hay Resend configurado · "failed" = Resend devolvió un error (conviene reintentar). */
export type SendResult = "sent" | "skipped" | "failed";

export type PublishAlert = {
  kind: "artículo" | "página";
  title: string;
  /** Enlace completo a lo que se publicó. */
  url: string;
  /** Fecha y hora en que se publicó (la que se programó). */
  at: Date;
};

export async function sendPublishAlert(alert: PublishAlert): Promise<SendResult> {
  if (!process.env.RESEND_API_KEY) return "skipped";
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { day, time } = arDateAndTime(alert.at);
    const title = escapeHtml(alert.title);
    const what = alert.kind === "artículo" ? "tu artículo" : "la página";
    const { error } = await resend.emails.send({
      from: FROM(),
      to: CONTACT_EMAIL,
      subject: `✦ Ya se publicó ${what}: ${alert.title}`,
      html: `
        <p><strong>Ya se publicó ${what} «${title}» ✦</strong></p>
        <p>Se publicó el ${escapeHtml(day)} a las ${escapeHtml(time)} (hora de Buenos Aires).</p>
        <p><a href="${escapeHtml(alert.url)}">Verlo en el sitio</a></p>
      `,
    });
    if (error) {
      console.error("Resend rechazó el aviso de publicación:", error);
      return "failed";
    }
    return "sent";
  } catch (error) {
    console.error("Error enviando el aviso de publicación:", error);
    return "failed";
  }
}

export type WaitlistAlert = {
  pageLabel: string;
  email: string;
  message: string | null;
};

export async function sendWaitlistAlert(entry: WaitlistAlert): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: FROM(),
      to: CONTACT_EMAIL,
      replyTo: entry.email,
      subject: `Reserva o consulta desde «Próximamente»: ${entry.pageLabel}`,
      html: `
        <p><strong>Alguien dejó su correo en la pantalla «Próximamente» de ${escapeHtml(entry.pageLabel)} ✦</strong></p>
        <p>Correo: <strong>${escapeHtml(entry.email)}</strong></p>
        ${
          entry.message
            ? `<p>Mensaje:</p><p>${escapeHtml(entry.message).replace(/\n/g, "<br/>")}</p>`
            : "<p>No dejó ningún mensaje.</p>"
        }
        <p>Puedes responderle directamente a este correo. La lista completa está en <a href="${siteUrl()}/admin/visibilidad">Panel → Visibilidad</a>.</p>
      `,
    });
  } catch (error) {
    console.error("Error enviando el aviso de lista de espera:", error);
  }
}
