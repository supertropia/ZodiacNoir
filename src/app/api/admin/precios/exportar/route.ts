import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { loadPriceMaster } from "@/lib/price-master-server";
import { buildPriceXlsx } from "@/lib/price-master-xlsx";

export const dynamic = "force-dynamic";

// Descarga la tabla maestra de precios como Excel (.xlsx).
export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const master = await loadPriceMaster();
    const origin = new URL(req.url).origin;
    const bytes = await buildPriceXlsx(master.rows, master.giftPct, origin);
    const today = new Date().toISOString().slice(0, 10);
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="precios-zodiac-noir-${today}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("No se pudo armar el Excel de precios:", error);
    return NextResponse.json({ error: "No se pudo armar el Excel." }, { status: 500 });
  }
}
