// Estadísticas de los códigos de descuento (Panel › Estadísticas): quién usó cada código, en qué compró y para
// qué red social o lugar se creó (lo que escribiste en la «nota» del código). Solo servidor.

import { prisma, safeQuery } from "@/lib/prisma";
import { loadServiceNames } from "@/lib/reading-services";
import { codeAvailability, type CodeAvailability } from "@/lib/discount-code-shared";

export type CodeUseRow = {
  id: string;
  email: string;
  when: Date;
  /** Producto o lectura donde se usó el código. */
  item: string;
  /** "paid" = se pagó · "reserved" = inició el pago y no lo terminó · "released" = el pago no se completó. */
  status: string;
};

export type CodeStatRow = {
  id: string;
  code: string;
  percent: number;
  /** Red social o lugar para el que se creó el código (la nota del código). */
  channel: string;
  availability: CodeAvailability;
  paid: number;
  started: number;
  uses: CodeUseRow[];
};

export type ChannelTotal = { channel: string; codes: number; paid: number; started: number };

export type CodeStatsInput = {
  codes: {
    id: string;
    code: string;
    percent: number;
    note: string | null;
    active: boolean;
    startsAt: Date | null;
    endsAt: Date | null;
    maxUses: number | null;
    usedCount: number;
    redemptions: { id: string; email: string; kind: string; refId: string; status: string; createdAt: Date; paidAt: Date | null }[];
  }[];
  /** Título de cada producto, por su id. */
  productTitles: Map<string, string>;
  /** Nombre de la lectura, por el id del pedido. */
  readingNames: Map<string, string>;
};

export const NO_CHANNEL = "Sin red asignada";

export function buildCodeStats(input: CodeStatsInput, now: Date = new Date()): { rows: CodeStatRow[]; channels: ChannelTotal[] } {
  const rows: CodeStatRow[] = input.codes.map((c) => {
    const uses: CodeUseRow[] = c.redemptions
      .map((r) => ({
        id: r.id,
        email: r.email,
        when: r.paidAt ?? r.createdAt,
        item:
          (r.kind === "reading" ? input.readingNames.get(r.refId) : input.productTitles.get(r.refId)) ??
          (r.kind === "reading" ? "Lectura" : "Producto"),
        status: r.status,
      }))
      .sort((a, b) => b.when.getTime() - a.when.getTime());
    return {
      id: c.id,
      code: c.code,
      percent: c.percent,
      channel: (c.note ?? "").trim() || NO_CHANNEL,
      availability: codeAvailability(c, now),
      paid: uses.filter((u) => u.status === "paid").length,
      started: uses.filter((u) => u.status === "reserved" || u.status === "released").length,
      uses,
    };
  });

  const byChannel = new Map<string, ChannelTotal>();
  for (const r of rows) {
    const key = r.channel.toLowerCase();
    const current = byChannel.get(key) ?? { channel: r.channel, codes: 0, paid: 0, started: 0 };
    current.codes += 1;
    current.paid += r.paid;
    current.started += r.started;
    byChannel.set(key, current);
  }
  const channels = Array.from(byChannel.values()).sort((a, b) => b.paid - a.paid || b.started - a.started);
  return { rows, channels };
}

/** Lee la base. Si algo falla devuelve vacío en vez de romper el panel (con failed = true). */
export async function getCodeStats(): Promise<{ rows: CodeStatRow[]; channels: ChannelTotal[]; failed: boolean }> {
  try {
    const codes = await safeQuery(() =>
      prisma.discountCode.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          redemptions: {
            orderBy: { createdAt: "desc" },
            take: 300,
            select: { id: true, email: true, kind: true, refId: true, status: true, createdAt: true, paidAt: true },
          },
        },
      })
    );
    const productIds = new Set<string>();
    const readingIds = new Set<string>();
    for (const c of codes) {
      for (const r of c.redemptions) (r.kind === "reading" ? readingIds : productIds).add(r.refId);
    }
    const [products, readings, serviceNames] = await Promise.all([
      productIds.size
        ? safeQuery(() => prisma.product.findMany({ where: { id: { in: Array.from(productIds) } }, select: { id: true, title: true } }))
        : Promise.resolve([] as { id: string; title: string }[]),
      readingIds.size
        ? safeQuery(() => prisma.readingOrder.findMany({ where: { id: { in: Array.from(readingIds) } }, select: { id: true, service: true } }))
        : Promise.resolve([] as { id: string; service: string }[]),
      loadServiceNames(),
    ]);
    const productTitles = new Map(products.map((p) => [p.id, p.title]));
    const readingNames = new Map(readings.map((r) => [r.id, serviceNames.get(r.service) ?? "Lectura"]));
    return { ...buildCodeStats({ codes, productTitles, readingNames }), failed: false };
  } catch (error) {
    console.error("No se pudieron leer las estadísticas de los códigos:", error);
    return { rows: [], channels: [], failed: true };
  }
}
