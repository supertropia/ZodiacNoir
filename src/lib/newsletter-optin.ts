import { prisma } from "@/lib/prisma";
import { isResendConfigured, syncContactToResend } from "@/lib/resend-contacts";

/**
 * Suma un correo al boletín (o lo reactiva si se había dado de baja). Solo se usa con personas que ya
 * comprobaron su correo (ingresaron con la sesión) y marcaron la casilla. Nunca lanza errores.
 */
export async function subscribeVerifiedEmail(email: string, source: string): Promise<boolean> {
  try {
    const clean = email.trim().toLowerCase();
    if (!clean) return false;
    await prisma.subscriber.upsert({
      where: { email: clean },
      update: { unsubscribedAt: null },
      create: { email: clean, source },
    });
    if (isResendConfigured()) {
      const synced = await syncContactToResend(clean, false);
      if (!synced.ok) console.error("No se pudo copiar el suscriptor a Resend:", synced.error);
    }
    return true;
  } catch (error) {
    console.error("No se pudo sumar el correo al boletín:", error);
    return false;
  }
}
