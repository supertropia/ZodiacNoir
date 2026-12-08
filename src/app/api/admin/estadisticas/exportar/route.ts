import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { loadStatsSheets } from "@/lib/stats-export-data";
import { buildStatsXlsx } from "@/lib/stats-export-xlsx";
import { viewDayKey } from "@/lib/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Descarga las estadísticas del sitio como Excel (.xlsx): productos, artículos, páginas, fuentes, países,
// botones, enlaces cortos, suscriptores y muestras gratis. Solo la administración puede descargarlo.
export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const origin = new URL(req.url).origin;
    const sheets = await loadStatsSheets(origin);
    const bytes = await buildStatsXlsx(sheets);
    const today = viewDayKey();
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="estadisticas-zodiac-noir-${today}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("No se pudo armar el Excel de estadísticas:", error);
    return NextResponse.json({ error: "No se pudo armar el Excel." }, { status: 500 });
  }
}
