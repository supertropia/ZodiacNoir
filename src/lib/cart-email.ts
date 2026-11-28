// Correo con los enlaces de descarga de una compra del carrito (varios PDF en un solo mensaje).
// Si Resend no está configurado o falla, no rompe el pago: la persona igual puede descargar sus PDF desde su cuenta.

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export type CartEmailItem = { title: string; fileUrl: string | null };

export async function sendCartDownloadEmail(to: string, items: CartEmailItem[]): Promise<void> {
  if (!process.env.RESEND_API_KEY || items.length === 0) return;
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    const list = items
      .map((item) => {
        const title = escapeHtml(item.title);
        return item.fileUrl
          ? `<li style="margin-bottom:10px"><strong>${title}</strong><br><a href="${escapeHtml(item.fileUrl)}">Descargar PDF</a></li>`
          : `<li style="margin-bottom:10px"><strong>${title}</strong><br>Tu PDF está en tu cuenta, en «Mi cuenta».</li>`;
      })
      .join("");
    await resend.emails.send({
      from: process.env.NEWSLETTER_FROM || "Zodiac Noir <onboarding@resend.dev>",
      to,
      subject: items.length === 1 ? `Tu PDF ya está listo: ${items[0].title}` : `Tus ${items.length} PDF ya están listos`,
      html: `
        <p>¡Gracias por tu compra en Zodiac Noir!</p>
        <p>Estos son tus PDF. Puedes descargarlos desde los enlaces:</p>
        <ul style="padding-left:18px">${list}</ul>
        <p>Guarda este correo por si quieres volver a descargarlos más adelante. También los encuentras siempre en «Mi cuenta».</p>
        <p>Que los disfrutes.</p>
      `,
    });
  } catch (error) {
    console.error("Error enviando el correo de descarga del carrito:", error);
  }
}
