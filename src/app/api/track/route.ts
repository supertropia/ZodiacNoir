import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { isNoTrackDevice } from "@/lib/no-track";
import { isLikelyBot } from "@/lib/views";
import { classifyTraffic, sanitizeCampaign } from "@/lib/traffic-sources";
import { normalizeTrackedPath, recordPageView } from "@/lib/site-traffic";
import { normalizeCountryCode } from "@/lib/countries";

export const dynamic = "force-dynamic";

/**
 * Registra una visita de cualquier página del sitio. La llama el navegador de la visitante
 * (componente SiteTracker). No cuenta: tus propias visitas como administradora, robots, el panel
 * de administración ni direcciones inventadas. Guarda el país (solo el código de 2 letras, nunca la IP).
 * Nunca devuelve un error a la visitante: si algo
 * falla, simplemente no se cuenta.
 */
export async function POST(req: Request) {
  try {
    if (isLikelyBot(req.headers.get("user-agent"))) {
      return NextResponse.json({ counted: false });
    }

    const body = (await req.json().catch(() => null)) as {
      path?: unknown;
      utm?: unknown;
      campaign?: unknown;
      ref?: unknown;
      entry?: unknown;
    } | null;
    if (!body) return NextResponse.json({ counted: false });

    if (isNoTrackDevice() || (await requireAdminSession())) {
      return NextResponse.json({ counted: false });
    }

    const path = await normalizeTrackedPath(body.path);
    if (!path) return NextResponse.json({ counted: false });

    const source = classifyTraffic({
      utmSource: typeof body.utm === "string" ? body.utm.slice(0, 60) : "",
      referrerHost: typeof body.ref === "string" ? body.ref.slice(0, 120) : "",
    });
    const campaign = sanitizeCampaign(body.campaign);

    // Vercel informa el país de cada pedido en este encabezado. Solo se guarda el código de 2 letras.
    const country = normalizeCountryCode(req.headers.get("x-vercel-ip-country"));

    await recordPageView({ path, source, campaign, entry: body.entry === true, country });
    return NextResponse.json({ counted: true });
  } catch (error) {
    console.error("Error registrando visita del sitio:", error);
    return NextResponse.json({ counted: false });
  }
}
