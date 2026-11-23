import { NextResponse } from "next/server";
import { isLikelyBot } from "@/lib/views";
import { isExcludedFromStats } from "@/lib/no-track";
import { classifyTraffic } from "@/lib/traffic-sources";
import { isBuyMethod, normalizeBuyPath, recordBuyClick } from "@/lib/buy-clicks";

export const dynamic = "force-dynamic";

/**
 * Cuenta un clic en un botón de compra: { method: "mercadopago" | "paypal" | "amazon", path: "/tienda/mi-libro", utm, ref }.
 * La llama el navegador de la visitante. Además de la página y el método, guarda de dónde llegó la persona
 * (YouTube, Instagram, newsletter…). No cuenta tus propios clics como administradora (ni los de los equipos o
 * correos marcados como «no contar») ni a los robots, y nunca devuelve un error: si algo falla, simplemente no se cuenta.
 */
export async function POST(req: Request) {
  try {
    if (isLikelyBot(req.headers.get("user-agent"))) return NextResponse.json({ counted: false });

    const body = (await req.json().catch(() => null)) as {
      method?: unknown;
      path?: unknown;
      utm?: unknown;
      ref?: unknown;
    } | null;
    if (!isBuyMethod(body?.method)) return NextResponse.json({ counted: false });

    if (await isExcludedFromStats()) return NextResponse.json({ counted: false });

    const path = await normalizeBuyPath(body?.path);
    if (!path) return NextResponse.json({ counted: false });

    const source = classifyTraffic({
      utmSource: typeof body?.utm === "string" ? body.utm.slice(0, 60) : "",
      referrerHost: typeof body?.ref === "string" ? body.ref.slice(0, 120) : "",
    });

    await recordBuyClick(body.method, path, source);
    return NextResponse.json({ counted: true });
  } catch (error) {
    console.error("Error contando un clic de compra:", error);
    return NextResponse.json({ counted: false });
  }
}
