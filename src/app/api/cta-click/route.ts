import { NextResponse } from "next/server";
import { isLikelyBot } from "@/lib/views";
import { isExcludedFromStats } from "@/lib/no-track";
import { classifyTraffic } from "@/lib/traffic-sources";
import { isCtaName, recordCtaClick } from "@/lib/home-cta";

export const dynamic = "force-dynamic";

/**
 * Cuenta un clic en un botón de la portada o de un artículo: { cta: "guia-quiero", utm: "youtube", ref: "" }.
 * La llama el navegador de la visitante. No cuenta tus propios clics como administradora (ni los de los equipos
 * marcados como «no contar») ni a los robots, y nunca devuelve un error: si algo falla, simplemente no se cuenta.
 */
export async function POST(req: Request) {
  try {
    if (isLikelyBot(req.headers.get("user-agent"))) return NextResponse.json({ counted: false });

    const body = (await req.json().catch(() => null)) as { cta?: unknown; utm?: unknown; ref?: unknown } | null;
    if (!isCtaName(body?.cta)) return NextResponse.json({ counted: false });

    if (await isExcludedFromStats()) return NextResponse.json({ counted: false });

    const source = classifyTraffic({
      utmSource: typeof body?.utm === "string" ? body.utm.slice(0, 60) : "",
      referrerHost: typeof body?.ref === "string" ? body.ref.slice(0, 120) : "",
    });

    await recordCtaClick(body.cta, source);
    return NextResponse.json({ counted: true });
  } catch (error) {
    console.error("Error contando un clic de botón:", error);
    return NextResponse.json({ counted: false });
  }
}
