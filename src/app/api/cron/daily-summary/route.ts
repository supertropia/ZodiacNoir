import { NextResponse } from "next/server";
import { refreshDailySummaries } from "@/lib/daily-summary";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Se ejecuta sola una vez al día, a las 0:00 de Argentina (ver vercel.json). Cuenta lo que pasó el día anterior
// (ventas, muestras, suscriptores, bajas, usuarios, comentarios, visitas y clics) y lo guarda para la ventanita del panel.
// Si la tarea estuvo caída, completa los días que falten (hasta 7).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
  try {
    return NextResponse.json({ ok: true, ...(await refreshDailySummaries()) });
  } catch (error) {
    console.error("Error en la tarea del resumen diario:", error);
    return NextResponse.json({ error: "Error en la tarea." }, { status: 500 });
  }
}
