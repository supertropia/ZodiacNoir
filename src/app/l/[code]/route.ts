import { NextResponse } from "next/server";
import { prisma, safeQuery } from "@/lib/prisma";
import { isLikelyBot } from "@/lib/views";
import { isExcludedFromStats } from "@/lib/no-track";
import { isValidCode, shortLinkTarget } from "@/lib/short-links";

export const dynamic = "force-dynamic";

/**
 * Link corto: /l/<código> redirige a la página guardada, con utm_source / utm_medium / utm_campaign puestos.
 * Cuenta el clic (sin robots ni tus propias visitas). Si el código no existe, lleva al inicio.
 * Nunca muestra un error a la visitante.
 */
export async function GET(req: Request, { params }: { params: { code: string } }) {
  const home = new URL("/", req.url);
  try {
    const code = params.code.toLowerCase();
    if (!isValidCode(code)) return NextResponse.redirect(home, 302);

    const link = await safeQuery(() => prisma.shortLink.findUnique({ where: { code } }));
    if (!link) return NextResponse.redirect(home, 302);

    if (!isLikelyBot(req.headers.get("user-agent")) && !(await isExcludedFromStats())) {
      await prisma.shortLink
        .update({ where: { id: link.id }, data: { clicks: { increment: 1 }, lastClickAt: new Date() } })
        .catch(() => {});
    }

    return NextResponse.redirect(new URL(shortLinkTarget(link), req.url), 302);
  } catch (error) {
    console.error("Error en link corto:", error);
    return NextResponse.redirect(home, 302);
  }
}
