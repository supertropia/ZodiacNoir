import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { getUsdArsQuote } from "@/lib/exchange-rate";
import { formatUsdAmount } from "@/lib/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Lee un monto escrito como texto ("USD 10", "US$ 9,99", "ARS 14.800", "$ 8.000").
// Devuelve la moneda y el número, o null si no se entiende. Formato argentino: punto de miles, coma decimal.
function parsePriceLabel(label: string | null | undefined): { currency: "USD" | "ARS"; amount: number } | null {
  if (!label) return null;
  const isUsd = /usd|us\$|u\$s|d[óo]lar/i.test(label);
  const match = label.match(/\d[\d.,]*/);
  if (!match) return null;
  let raw = match[0].replace(/[.,]+$/, "");
  if (raw.includes(",")) raw = raw.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(raw)) raw = raw.replace(/\./g, "");
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { currency: isUsd ? "USD" : "ARS", amount };
}

// Pasa a dólares los productos que todavía tienen solo precio en pesos.
// - { apply: false }: solo muestra la conversión propuesta (no cambia nada).
// - { apply: true }: guarda el precio en USD de cada producto.
// Se usa el dólar blue de hoy SIN margen (el margen se aplica recién al cobrar en pesos) y se redondea
// al dólar entero más cercano. Los productos que ya tienen precio en USD no se tocan, ni tampoco las colecciones
// (una colección no tiene precio propio: muestra el más bajo de sus diseños).
export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const body = await req.json().catch(() => ({}));
    const apply = body?.apply === true;

    const quote = await getUsdArsQuote();
    if (!quote || !quote.baseRate) {
      return NextResponse.json(
        { error: "No se pudo obtener la cotización del dólar blue ahora. Inténtalo en unos minutos." },
        { status: 503 }
      );
    }

    const products = await prisma.product.findMany({
      where: { priceUsd: null, isCollection: false },
      orderBy: { createdAt: "asc" },
      select: { id: true, title: true, priceArs: true, priceLabel: true },
    });

    type Item = { id: string; title: string; priceArs: number | null; priceUsd: number | null; fromLabel: string | null };

    const items: Item[] = products.map((p) => {
      // 1) Precio en pesos guardado como número.
      if (p.priceArs && p.priceArs > 0) {
        const usd = Math.max(1, Math.round(p.priceArs / quote.baseRate));
        return { id: p.id, title: p.title, priceArs: p.priceArs, priceUsd: usd, fromLabel: null };
      }
      // 2) Si no hay número, se lee el texto del precio ("USD 10" o "ARS 8.000").
      const parsed = parsePriceLabel(p.priceLabel);
      if (parsed?.currency === "USD") {
        return { id: p.id, title: p.title, priceArs: null, priceUsd: Math.round(parsed.amount * 100) / 100, fromLabel: p.priceLabel };
      }
      if (parsed?.currency === "ARS") {
        const usd = Math.max(1, Math.round(parsed.amount / quote.baseRate));
        return { id: p.id, title: p.title, priceArs: parsed.amount, priceUsd: usd, fromLabel: p.priceLabel };
      }
      return { id: p.id, title: p.title, priceArs: null, priceUsd: null, fromLabel: p.priceLabel || null };
    });

    let updated = 0;
    if (apply) {
      for (const item of items) {
        if (!item.priceUsd) continue;
        await prisma.product.update({
          where: { id: item.id },
          data: { priceUsd: item.priceUsd, priceLabel: formatUsdAmount(item.priceUsd) },
        });
        updated += 1;
      }
    }

    return NextResponse.json({ ok: true, applied: apply, updated, rate: quote.baseRate, items });
  } catch (err) {
    console.error("Error al convertir precios a USD:", err);
    return NextResponse.json({ error: "No se pudieron convertir los precios." }, { status: 500 });
  }
}
