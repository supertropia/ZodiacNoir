import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import {
  REMINDER_CODE_DAYS,
  REMINDER_CODE_PCT,
  buildReminderEmail1,
  buildReminderEmail2,
  setRemindersEnabled,
} from "@/lib/cart-reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// El gran ojo del carrito: enciende o apaga los recordatorios y envía correos de prueba a la propia administración.
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as { action?: unknown; enabled?: unknown };

  try {
    if (body.action === "toggle") {
      await setRemindersEnabled(body.enabled === true);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "test") {
      const to = session.user?.email;
      if (!to) return NextResponse.json({ error: "No encontré tu correo." }, { status: 400 });
      if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "Falta configurar el envío de correos (RESEND_API_KEY)." }, { status: 400 });

      const items = [
        { title: "Producto de ejemplo uno", priceUsd: 18 },
        { title: "Producto de ejemplo dos", priceUsd: 12 },
      ];
      const token = "prueba";
      const mail1 = buildReminderEmail1({ name: session.user?.name, items, token });
      const mail2 = buildReminderEmail2({
        name: session.user?.name,
        items,
        code: "PRUEBA5",
        pct: REMINDER_CODE_PCT,
        validUntil: new Date(Date.now() + REMINDER_CODE_DAYS * 24 * 60 * 60 * 1000),
        token,
      });

      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      const from = process.env.NEWSLETTER_FROM || "Zodiac Noir <onboarding@resend.dev>";
      for (const [i, mail] of [mail1, mail2].entries()) {
        const { error } = await resend.emails.send({
          from,
          to,
          subject: `[PRUEBA ${i + 1} de 2] ${mail.subject}`,
          html: mail.html,
          text: mail.text,
        });
        if (error) throw new Error(error.message);
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
      return NextResponse.json({ ok: true, to });
    }

    return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
  } catch (error) {
    console.error("Error en El gran ojo del carrito:", error);
    return NextResponse.json({ error: "No se pudo completar la acción." }, { status: 500 });
  }
}
