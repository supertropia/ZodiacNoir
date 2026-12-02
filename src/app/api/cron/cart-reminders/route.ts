import { NextResponse } from "next/server";
import { runCartReminders } from "@/lib/cart-reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Se ejecuta sola una vez al día (ver vercel.json). Envía los recordatorios del carrito (El gran ojo del carrito).
// Solo funciona si el interruptor del panel está encendido; las reglas están en src/lib/cart-reminders.ts.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
  try {
    return NextResponse.json(await runCartReminders());
  } catch (error) {
    console.error("Error en la tarea de recordatorios del carrito:", error);
    return NextResponse.json({ error: "Error en la tarea." }, { status: 500 });
  }
}
