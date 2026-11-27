import { prisma, safeQuery } from "@/lib/prisma";
import { viewDayKey, viewDayKeyDaysAgo } from "@/lib/views";
import { loadServiceNames } from "@/lib/reading-services";

/**
 * Ventas para el panel (Panel → Ventas): reúne las compras de productos, las membresías y las lecturas,
 * de todos los medios de pago, en una sola lista con totales.
 *
 * Importante: el sitio no guarda el monto exacto cobrado en productos y membresías. Para esos se usa el
 * precio en dólares que tiene publicado hoy el producto o el plan (en las lecturas sí es el monto real).
 * Los totales cuentan solo ventas confirmadas: compras pagadas, membresías activas y lecturas pagadas o entregadas.
 */

export type SaleKind = "producto" | "membresia" | "lectura";
export type SaleTone = "ok" | "warn" | "off";

export type SaleRow = {
  id: string;
  date: Date;
  kind: SaleKind;
  item: string;
  email: string;
  provider: string;
  stateLabel: string;
  tone: SaleTone;
  amountUsd: number | null;
  /** true si cuenta en los totales (venta confirmada y no devuelta). */
  counted: boolean;
  /** Código de descuento que se usó en esta compra (si se encontró), con la red/nota con que se creó. */
  coupon: { code: string; percent: number; channel: string } | null;
  /** Nombre de la campaña que estaba activa cuando se hizo la compra (si había una). */
  campaign: string | null;
};

/** Un uso de código ya pagado (de la tabla CodeRedemption). */
export type PaidRedemption = {
  kind: string;
  refId: string;
  email: string;
  paidAt: Date;
  code: string;
  percent: number;
  channel: string;
};

/** Una campaña con fechas: un evento armado del calendario o un descuento propio con fechas. */
export type CampaignWindow = {
  name: string;
  startsAt: Date;
  endsAt: Date;
  /** Descuento propio: solo cuenta para los productos que lo tienen. null = evento del calendario (todos los PDF). */
  discountId: string | null;
};

/** Máximo de horas entre el pago del código y la compra para darlos por la misma operación. */
const COUPON_MATCH_HOURS = 36;

export function findCoupon(
  redemptions: PaidRedemption[],
  kind: "product" | "reading",
  refId: string,
  email: string,
  at: Date
): PaidRedemption | null {
  const mail = email.trim().toLowerCase();
  let best: PaidRedemption | null = null;
  let bestGap = Infinity;
  for (const r of redemptions) {
    if (r.kind !== kind || r.refId !== refId || r.email.trim().toLowerCase() !== mail) continue;
    const gap = Math.abs(r.paidAt.getTime() - at.getTime());
    if (kind === "product" && gap > COUPON_MATCH_HOURS * 3600_000) continue;
    if (gap < bestGap) {
      best = r;
      bestGap = gap;
    }
  }
  return best;
}

export function findCampaign(windows: CampaignWindow[], at: Date, productDiscountId: string | null): string | null {
  const t = at.getTime();
  const hit = windows
    .filter((w) => w.startsAt.getTime() <= t && t < w.endsAt.getTime() && (w.discountId === null || w.discountId === productDiscountId))
    .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime())[0];
  return hit ? hit.name : null;
}

export const KIND_LABELS: Record<SaleKind, string> = {
  producto: "Producto",
  membresia: "Membresía",
  lectura: "Lectura",
};

export function providerLabel(provider: string): string {
  if (provider === "paypal") return "PayPal";
  if (provider === "mercadopago") return "Mercado Pago";
  if (provider === "lemonsqueezy") return "Lemon Squeezy";
  return provider || "—";
}

// Datos mínimos que se necesitan de la base (permite probar la lógica sin base de datos).
export type SalesInput = {
  purchases: {
    id: string;
    email: string;
    provider: string;
    status: string;
    createdAt: Date;
    productId?: string;
    product: { title: string; priceUsd: number | null; discountId?: string | null } | null;
  }[];
  subscriptions: {
    id: string;
    email: string;
    provider: string;
    status: string;
    createdAt: Date;
    plan: { name: string; priceUsd: number | null } | null;
  }[];
  readings: {
    id: string;
    email: string;
    provider: string;
    status: string;
    service: string;
    priceUsd: number;
    paidAt: Date | null;
    createdAt: Date;
  }[];
  /** Nombre de cada servicio de lecturas, por su identificador. */
  serviceNames: Map<string, string>;
  /** Usos de códigos ya pagados (para saber qué compras usaron un código). Opcional. */
  redemptions?: PaidRedemption[];
  /** Campañas con fechas (para saber qué compras se hicieron durante una campaña). Opcional. */
  campaigns?: CampaignWindow[];
};

export type SalesData = {
  rows: SaleRow[];
  /** Membresías iniciadas que todavía no se confirmaron (no son ventas). */
  pendingMemberships: number;
};

function couponOf(r: PaidRedemption | null): SaleRow["coupon"] {
  return r ? { code: r.code, percent: r.percent, channel: r.channel } : null;
}

const ACTIVE_SUBSCRIPTION = ["active", "on_trial"];

export function buildSales(input: SalesInput): SalesData {
  const rows: SaleRow[] = [];
  const redemptions = input.redemptions ?? [];
  const campaigns = input.campaigns ?? [];

  for (const p of input.purchases) {
    const refunded = p.status === "refunded";
    const paid = p.status === "paid";
    if (!paid && !refunded) continue;
    rows.push({
      id: `p-${p.id}`,
      date: p.createdAt,
      kind: "producto",
      item: p.product?.title ?? "Producto eliminado",
      email: p.email,
      provider: p.provider,
      stateLabel: refunded ? "Devuelta" : "Pagada",
      tone: refunded ? "off" : "ok",
      amountUsd: p.product?.priceUsd ?? null,
      counted: paid,
      coupon: couponOf(p.productId ? findCoupon(redemptions, "product", p.productId, p.email, p.createdAt) : null),
      campaign: findCampaign(campaigns, p.createdAt, p.product?.discountId ?? null),
    });
  }

  let pendingMemberships = 0;
  for (const s of input.subscriptions) {
    if (s.status === "pending") {
      pendingMemberships += 1;
      continue;
    }
    const active = ACTIVE_SUBSCRIPTION.includes(s.status);
    rows.push({
      id: `s-${s.id}`,
      date: s.createdAt,
      kind: "membresia",
      item: s.plan?.name ?? "Membresía",
      email: s.email,
      provider: s.provider,
      stateLabel: active ? "Activa" : s.status === "cancelled" ? "Cancelada" : s.status === "paused" ? "Pausada" : s.status,
      tone: active ? "ok" : "off",
      amountUsd: s.plan?.priceUsd ?? null,
      counted: active,
      coupon: null,
      campaign: null,
    });
  }

  for (const r of input.readings) {
    const refunded = r.status === "refunded";
    const done = r.status === "paid" || r.status === "delivered";
    if (!done && !refunded) continue;
    rows.push({
      id: `r-${r.id}`,
      date: r.paidAt ?? r.createdAt,
      kind: "lectura",
      item: input.serviceNames.get(r.service) ?? "Lectura",
      email: r.email,
      provider: r.provider,
      stateLabel: refunded ? "Devuelta" : r.status === "delivered" ? "Entregada" : "Pagada · por entregar",
      tone: refunded ? "off" : r.status === "delivered" ? "ok" : "warn",
      amountUsd: r.priceUsd,
      counted: done,
      coupon: couponOf(findCoupon(redemptions, "reading", r.id, r.email, r.paidAt ?? r.createdAt)),
      campaign: null,
    });
  }

  rows.sort((a, b) => b.date.getTime() - a.date.getTime());
  return { rows, pendingMemberships };
}

export type PeriodTotal = { label: string; count: number; usd: number };
export type MonthTotal = { key: string; label: string; count: number; usd: number };
export type ProviderTotal = { provider: string; count: number };

export type SalesSummary = {
  periods: PeriodTotal[];
  months: MonthTotal[];
  providers: ProviderTotal[];
  refunded: number;
  /** Ventas confirmadas que usaron un código de descuento. */
  withCoupon: { count: number; usd: number };
  /** Ventas confirmadas hechas durante una campaña. */
  duringCampaign: { count: number; usd: number };
  /** Por campaña: cuántas ventas tuvo. */
  byCampaign: { name: string; count: number; usd: number }[];
  /** Por código: cuántas ventas tuvo (con la red/nota con que se creó). */
  byCoupon: { code: string; channel: string; count: number }[];
};

function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("es-AR", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** Totales por período, por mes (últimos 6) y por medio de pago. Los días se cuentan en horario de Argentina. */
export function summarizeSales(rows: SaleRow[], now: Date = new Date()): SalesSummary {
  const counted = rows.filter((r) => r.counted);
  const from7 = viewDayKeyDaysAgo(6, now);
  const from30 = viewDayKeyDaysAgo(29, now);

  const total = (list: SaleRow[]) => ({
    count: list.length,
    usd: list.reduce((sum, r) => sum + (r.amountUsd ?? 0), 0),
  });
  const dayOf = (r: SaleRow) => viewDayKey(r.date);

  const periods: PeriodTotal[] = [
    { label: "Últimos 7 días", ...total(counted.filter((r) => dayOf(r) >= from7)) },
    { label: "Últimos 30 días", ...total(counted.filter((r) => dayOf(r) >= from30)) },
    { label: "En total", ...total(counted) },
  ];

  // Los 6 meses que terminan en el mes actual (en horario de Argentina).
  const [cy, cm] = viewDayKey(now).slice(0, 7).split("-").map(Number);
  const months: MonthTotal[] = [];
  for (let i = 0; i < 6; i++) {
    const idx = cy * 12 + (cm - 1) - i;
    const key = `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
    const inMonth = counted.filter((r) => dayOf(r).slice(0, 7) === key);
    months.push({ key, label: monthLabel(key), ...total(inMonth) });
  }

  const byProvider = new Map<string, number>();
  for (const r of counted) byProvider.set(r.provider, (byProvider.get(r.provider) ?? 0) + 1);
  const providers = Array.from(byProvider, ([provider, count]) => ({ provider, count })).sort((a, b) => b.count - a.count);

  const campaignMap = new Map<string, { name: string; count: number; usd: number }>();
  const couponMap = new Map<string, { code: string; channel: string; count: number }>();
  for (const r of counted) {
    if (r.campaign) {
      const c = campaignMap.get(r.campaign) ?? { name: r.campaign, count: 0, usd: 0 };
      c.count += 1;
      c.usd += r.amountUsd ?? 0;
      campaignMap.set(r.campaign, c);
    }
    if (r.coupon) {
      const c = couponMap.get(r.coupon.code) ?? { code: r.coupon.code, channel: r.coupon.channel, count: 0 };
      c.count += 1;
      couponMap.set(r.coupon.code, c);
    }
  }

  return {
    periods,
    months,
    providers,
    refunded: rows.filter((r) => r.stateLabel === "Devuelta").length,
    withCoupon: total(counted.filter((r) => r.coupon)),
    duringCampaign: total(counted.filter((r) => r.campaign)),
    byCampaign: Array.from(campaignMap.values()).sort((a, b) => b.count - a.count),
    byCoupon: Array.from(couponMap.values()).sort((a, b) => b.count - a.count),
  };
}

/**
 * Códigos pagados y campañas con fechas, para marcar en cada venta si usó un código o si fue durante una campaña.
 * Si esto falla, las ventas se muestran igual, solo sin esas marcas.
 */
async function loadPromoContext(): Promise<{ redemptions: PaidRedemption[]; campaigns: CampaignWindow[] }> {
  try {
    const [paid, events, discounts] = await Promise.all([
      safeQuery(() =>
        prisma.codeRedemption.findMany({
          where: { status: "paid", paidAt: { not: null } },
          orderBy: { paidAt: "desc" },
          take: 3000,
          select: { kind: true, refId: true, email: true, paidAt: true, percent: true, code: { select: { code: true, note: true } } },
        })
      ),
      // Eventos del calendario que están armados (los detenidos con «Detener ahora» ya no figuran).
      safeQuery(() => prisma.campaignEvent.findMany({ where: { armed: true }, select: { name: true, startsAt: true, endsAt: true } })),
      safeQuery(() =>
        prisma.discount.findMany({
          where: { startsAt: { not: null }, endsAt: { not: null } },
          select: { id: true, name: true, startsAt: true, endsAt: true },
        })
      ),
    ]);
    const redemptions: PaidRedemption[] = paid.flatMap((r) =>
      r.paidAt
        ? [{ kind: r.kind, refId: r.refId, email: r.email, paidAt: r.paidAt, code: r.code.code, percent: r.percent, channel: (r.code.note ?? "").trim() }]
        : []
    );
    const campaigns: CampaignWindow[] = [
      ...events.map((e) => ({ name: e.name, startsAt: e.startsAt, endsAt: e.endsAt, discountId: null })),
      ...discounts.flatMap((d) => (d.startsAt && d.endsAt ? [{ name: d.name, startsAt: d.startsAt, endsAt: d.endsAt, discountId: d.id }] : [])),
    ];
    return { redemptions, campaigns };
  } catch (error) {
    console.error("No se pudieron leer los códigos y campañas para las ventas:", error);
    return { redemptions: [], campaigns: [] };
  }
}

/** Lee la base y arma la lista. Si algo falla devuelve vacío en vez de romper el panel (con failed = true). */
export async function getSalesData(): Promise<SalesData & { failed: boolean }> {
  try {
    const [purchases, subscriptions, readings] = await Promise.all([
      safeQuery(() =>
        prisma.purchase.findMany({
          orderBy: { createdAt: "desc" },
          take: 1000,
          include: { product: { select: { title: true, priceUsd: true, discountId: true } } },
        })
      ),
      safeQuery(() =>
        prisma.subscription.findMany({
          orderBy: { createdAt: "desc" },
          take: 1000,
          include: { plan: { select: { name: true, priceUsd: true } } },
        })
      ),
      safeQuery(() =>
        prisma.readingOrder.findMany({
          // Los pedidos de prueba (USD 1, hechos desde la administración) no cuentan como ventas.
          where: { isTest: false },
          orderBy: { createdAt: "desc" },
          take: 1000,
          select: {
            id: true, email: true, provider: true, status: true, service: true, priceUsd: true, paidAt: true, createdAt: true,
          },
        })
      ),
    ]);
    const serviceNames = await loadServiceNames();
    const { redemptions, campaigns } = await loadPromoContext();
    return { ...buildSales({ purchases, subscriptions, readings, serviceNames, redemptions, campaigns }), failed: false };
  } catch (error) {
    console.error("No se pudieron leer las ventas:", error);
    return { rows: [], pendingMemberships: 0, failed: true };
  }
}
