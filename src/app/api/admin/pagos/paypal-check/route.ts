import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { checkPaypalLiveConnection } from "@/lib/paypal-check";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Solo para la administración. Comprueba que las claves de PayPal real sean válidas. No cobra nada.
export async function POST() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  const result = await checkPaypalLiveConnection();
  return NextResponse.json(result);
}
