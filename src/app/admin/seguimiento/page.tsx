import { prisma, safeQuery } from "@/lib/prisma";
import { FollowUpTable, type FollowUpRow, type ReplyState } from "@/components/admin/FollowUpTable";
import { REMINDER_FIRST_HOURS, REMINDER_SECOND_DAYS, getRemindersEnabled } from "@/lib/cart-reminders";
import { sourceLabel as trafficSourceLabel } from "@/lib/traffic-sources";
import { REPLY_KEY_PREFIX } from "@/lib/seguimiento";

export const metadata = { title: "Seguimiento de interés · Panel" };
export const dynamic = "force-dynamic";

const LIMIT = 1500;
const BA = "America/Argentina/Buenos_Aires";

type SampleRec = {
  email: string;
  name: string | null;
  productId: string;
  productTitle: string;
  createdAt: Date;
  sampleSentAt: Date | null;
  followUpDueAt: Date;
  followUpSentAt: Date | null;
  followUpSkipped: string | null;
  source: string;
  campaign: string;
};
type GiftRec = {
  email: string;
  name: string | null;
  source: string;
  campaign: string;
  createdAt: Date;
  sentAt: Date | null;
  gift: { title: string };
};
type CartItemRec = { email: string; productId: string; addedAt: Date };
type ReminderRec = {
  email: string;
  step1SentAt: Date | null;
  step2SentAt: Date | null;
  step2Skipped: string | null;
  code: string | null;
  optedOutAt: Date | null;
};
type SubRec = { email: string; name: string | null; source: string | null; unsubscribedAt: Date | null };
type PurchaseRec = { email: string; productId: string; createdAt: Date };
type OrderRec = { email: string; paidAt: Date | null };
type ProductRec = { id: string; title: string };
type SettingRec = { key: string; value: string };

// Cómo se muestra el origen de cada suscripción (lo mismo que en Newsletter).
const SUB_SOURCE_LABELS: Record<string, string> = {
  recomendado: "Recomendado por otras personas",
  "web-portada": "Portada del sitio",
  "web-articulo": "Artículos del blog",
  "web-newsletter": "Página /newsletter",
  "web-otra": "Otras páginas del sitio",
};

function originLabel(source: string | null | undefined, campaign = ""): string {
  const key = (source ?? "").trim();
  // «muestra-producto» y «regalo» dicen por dónde se captó el correo, no de qué red llegó la persona.
  if (!key || key === "muestra-producto" || key === "regalo") return "Sin dato";
  const base = SUB_SOURCE_LABELS[key] ?? (trafficSourceLabel(key) !== key ? trafficSourceLabel(key) : `Etiqueta: ${key}`);
  return campaign ? `${base} · campaña ${campaign}` : base;
}

function day(date: Date): string {
  return new Intl.DateTimeFormat("es-AR", { timeZone: BA, day: "2-digit", month: "2-digit" }).format(date);
}

export default async function SeguimientoPage() {
  const now = Date.now();
  const [remindersOn, samples, gifts, cartItems, reminders, subs, purchases, orders, settings] = await Promise.all([
    getRemindersEnabled(),
    safeQuery(() => prisma.sampleRequest.findMany({ orderBy: { createdAt: "desc" }, take: LIMIT })) as unknown as Promise<SampleRec[]>,
    safeQuery(() => prisma.giftSignup.findMany({ orderBy: { createdAt: "desc" }, take: LIMIT, include: { gift: { select: { title: true } } } })) as unknown as Promise<GiftRec[]>,
    safeQuery(() => prisma.cartItem.findMany({ orderBy: { addedAt: "desc" }, take: LIMIT })) as unknown as Promise<CartItemRec[]>,
    safeQuery(() => prisma.cartReminder.findMany({ orderBy: { createdAt: "desc" }, take: LIMIT })) as unknown as Promise<ReminderRec[]>,
    safeQuery(() => prisma.subscriber.findMany({ select: { email: true, name: true, source: true, unsubscribedAt: true }, take: 5000 })) as unknown as Promise<SubRec[]>,
    safeQuery(() => prisma.purchase.findMany({ where: { status: "paid" }, select: { email: true, productId: true, createdAt: true }, take: 5000 })) as unknown as Promise<PurchaseRec[]>,
    safeQuery(() => prisma.cartOrder.findMany({ where: { status: "paid" }, select: { email: true, paidAt: true }, take: 5000 })) as unknown as Promise<OrderRec[]>,
    safeQuery(() => prisma.siteSetting.findMany({ where: { key: { startsWith: REPLY_KEY_PREFIX } } })) as unknown as Promise<SettingRec[]>,
  ]);

  const productIds = Array.from(new Set(cartItems.map((c) => c.productId)));
  const products = productIds.length
    ? await (safeQuery(() => prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, title: true } })) as unknown as Promise<ProductRec[]>)
    : [];
  const titleById = new Map(products.map((p) => [p.id, p.title]));

  const subByEmail = new Map(subs.map((s) => [s.email.toLowerCase(), s]));
  const reminderByEmail = new Map(reminders.map((r) => [r.email.toLowerCase(), r]));

  const boughtProduct = (email: string, productId: string, since: Date) =>
    purchases.some((p) => p.email.toLowerCase() === email && p.productId === productId && p.createdAt >= since);
  const boughtAnything = (email: string, since: Date) =>
    purchases.some((p) => p.email.toLowerCase() === email && p.createdAt >= since) ||
    orders.some((o) => o.email.toLowerCase() === email && o.paidAt && o.paidAt >= since);

  const initialReplies: Record<string, ReplyState> = {};
  for (const row of settings) {
    try {
      const parsed = JSON.parse(row.value) as { replied?: boolean; note?: string };
      initialReplies[row.key.slice(REPLY_KEY_PREFIX.length)] = { replied: parsed.replied === true, note: typeof parsed.note === "string" ? parsed.note : "" };
    } catch {
      // fila dañada: se ignora
    }
  }

  const rows: FollowUpRow[] = [];

  // 1) Muestras gratis de productos (y adelanto de la guía)
  for (const r of samples) {
    const email = r.email.toLowerCase();
    const sub = subByEmail.get(email);
    let followUp: string;
    let stage: FollowUpRow["stage"];
    let tone: FollowUpRow["tone"];
    if (r.followUpSentAt) {
      followUp = `Correo de seguimiento enviado el ${day(r.followUpSentAt)}`;
      stage = "enviado";
      tone = "ok";
    } else if (r.followUpSkipped === "baja") {
      followUp = "No se envió: se dio de baja del newsletter";
      stage = "no-enviado";
      tone = "off";
    } else if (r.followUpSkipped === "compro") {
      followUp = "No hizo falta: ya compró el producto";
      stage = "no-enviado";
      tone = "ok";
    } else if (r.followUpSkipped === "vencido") {
      followUp = "No se envió: la tarea estuvo parada y se pasó el plazo";
      stage = "no-enviado";
      tone = "bad";
    } else if (!r.sampleSentAt) {
      followUp = "En espera: la muestra no llegó a enviarse (revisar el envío de correos)";
      stage = "pendiente";
      tone = "bad";
    } else if (r.followUpDueAt.getTime() > now) {
      followUp = `Programado para el ${day(r.followUpDueAt)} (2 días después del pedido)`;
      stage = "pendiente";
      tone = "wait";
    } else {
      followUp = "Le toca: sale en el próximo envío diario (12:00 h)";
      stage = "pendiente";
      tone = "wait";
    }
    rows.push({
      key: `m-${r.email}-${r.productId}`,
      email: r.email,
      name: r.name ?? sub?.name ?? "",
      kind: "muestra",
      interest: r.productTitle,
      when: r.createdAt.toISOString(),
      from: "Pidió la muestra gratis",
      origin: r.source ? originLabel(r.source, r.campaign) : originLabel(sub?.source),
      followUp,
      stage,
      tone,
      bought: boughtProduct(email, r.productId, r.createdAt),
      unsubscribed: Boolean(sub?.unsubscribedAt),
    });
  }

  // 2) Carritos (una fila por persona)
  const cartByEmail = new Map<string, { titles: string[]; last: Date }>();
  for (const item of cartItems) {
    const key = item.email.toLowerCase();
    const entry = cartByEmail.get(key) ?? { titles: [], last: item.addedAt };
    entry.titles.push(titleById.get(item.productId) ?? "Producto que ya no está");
    if (item.addedAt > entry.last) entry.last = item.addedAt;
    cartByEmail.set(key, entry);
  }
  cartByEmail.forEach((cart, email) => {
    const sub = subByEmail.get(email);
    const rem = reminderByEmail.get(email);
    let followUp: string;
    let stage: FollowUpRow["stage"];
    let tone: FollowUpRow["tone"];
    if (rem?.optedOutAt) {
      followUp = "Pidió no recibir recordatorios";
      stage = "no-enviado";
      tone = "off";
    } else if (rem?.step2SentAt) {
      followUp = `Recordatorio enviado y, el ${day(rem.step2SentAt)}, código de descuento ${rem.code ?? ""}`.trim();
      stage = "enviado";
      tone = "ok";
    } else if (rem?.step1SentAt) {
      followUp = rem.step2Skipped
        ? `Recordatorio 1 enviado el ${day(rem.step1SentAt)} · sin código: ${rem.step2Skipped}`
        : `Recordatorio 1 enviado el ${day(rem.step1SentAt)} · el código sale a los ${REMINDER_SECOND_DAYS} días si no compra`;
      stage = "enviado";
      tone = "ok";
    } else if (!remindersOn) {
      followUp = "Los recordatorios están apagados (se encienden en «El gran ojo del carrito»)";
      stage = "sin";
      tone = "bad";
    } else {
      const hours = (now - cart.last.getTime()) / 3600000;
      followUp = hours >= REMINDER_FIRST_HOURS ? "Le toca el recordatorio en el próximo envío diario" : `Esperando ${REMINDER_FIRST_HOURS} h para enviarle el recordatorio`;
      stage = "pendiente";
      tone = "wait";
    }
    rows.push({
      key: `c-${email}`,
      email,
      name: sub?.name ?? "",
      kind: "carrito",
      interest: cart.titles.join(" · "),
      when: cart.last.toISOString(),
      from: "Dejó productos en el carrito",
      origin: originLabel(sub?.source),
      followUp,
      stage,
      tone,
      bought: boughtAnything(email, cart.last),
      unsubscribed: Boolean(sub?.unsubscribedAt),
    });
  });

  // 3) Regalos gratis (guías para captar correos). Hoy no tienen correo de seguimiento.
  for (const g of gifts) {
    const email = g.email.toLowerCase();
    const sub = subByEmail.get(email);
    rows.push({
      key: `g-${g.email}-${g.createdAt.getTime()}`,
      email: g.email,
      name: g.name ?? sub?.name ?? "",
      kind: "regalo",
      interest: g.gift.title,
      when: g.createdAt.toISOString(),
      from: "Pidió el regalo gratis",
      origin: g.source ? originLabel(g.source, g.campaign) : originLabel(sub?.source),
      followUp: g.sentAt ? `Regalo enviado el ${day(g.sentAt)}. Los regalos no tienen correo de seguimiento` : "El regalo no llegó a enviarse (revisar el envío de correos)",
      stage: "sin",
      tone: g.sentAt ? "off" : "bad",
      bought: boughtAnything(email, g.createdAt),
      unsubscribed: Boolean(sub?.unsubscribedAt),
    });
  }

  rows.sort((a, b) => new Date(b.when).getTime() - new Date(a.when).getTime());

  const emails = new Set(rows.map((r) => r.email.toLowerCase()));
  const count = (stage: FollowUpRow["stage"]) => rows.filter((r) => r.stage === stage).length;
  const repliedCount = Array.from(emails).filter((e) => initialReplies[e]?.replied).length;
  const boughtCount = Array.from(emails).filter((e) => rows.some((r) => r.email.toLowerCase() === e && r.bought)).length;
  const lost = rows.filter((r) => !r.bought && !r.unsubscribed).length;

  const stat = (n: number, label: string) => (
    <div className="rounded-xl border border-gold/20 bg-noir-surface/50 p-4 text-center">
      <p className="font-display text-3xl text-gold-pale">{n}</p>
      <p className="mt-1 font-ui text-xs text-gold-pale/70">{label}</p>
    </div>
  );

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-3xl text-gold-pale">📬 Seguimiento de interés</h1>
        <p className="mt-2 max-w-3xl font-body text-lg leading-relaxed text-gold-pale/85">
          Aquí está en una sola lista cada persona que mostró interés en algo: pidió una muestra gratis, dejó productos en el carrito o
          pidió un regalo. Ves qué la atrajo, de dónde llegó, si ya se le envió el correo de seguimiento, si respondió y si terminó
          comprando. Las que no compraron son tus ventas pendientes.
        </p>
        <p className="mt-3 max-w-3xl font-ui text-sm leading-relaxed text-gold-pale/70">
          Los correos de seguimiento salen solos: el de muestras a los 2 días del pedido y los del carrito a las {REMINDER_FIRST_HOURS} horas. Las
          respuestas llegan a tu bandeja de correo (zodiacnoir@zodiacnoirweb.com), no al sitio: por eso el «Respondió» lo marcas tú con un clic,
          y puedes dejar una nota. Los regalos gratis no tienen correo de seguimiento todavía.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
        {stat(emails.size, "Personas con interés")}
        {stat(count("enviado"), "Seguimiento enviado")}
        {stat(count("pendiente"), "Pendiente de enviar")}
        {stat(count("no-enviado"), "No se envió")}
        {stat(repliedCount, "Respondieron")}
        {stat(boughtCount, "Compraron")}
        {stat(lost, "Ventas pendientes")}
      </section>

      <section>
        {rows.length === 0 ? (
          <p className="font-body text-gold-pale/70">Todavía no hay personas con interés registrado.</p>
        ) : (
          <FollowUpTable rows={rows} initialReplies={initialReplies} />
        )}
      </section>
    </div>
  );
}
