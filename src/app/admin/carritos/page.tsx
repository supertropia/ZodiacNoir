import { prisma, safeQuery } from "@/lib/prisma";
import { CartEyeControls } from "@/components/admin/CartEyeControls";
import {
  REMINDER_CODE_DAYS,
  REMINDER_CODE_PCT,
  REMINDER_FIRST_HOURS,
  REMINDER_MIN_USD,
  REMINDER_SECOND_DAYS,
  getRemindersEnabled,
} from "@/lib/cart-reminders";

export const metadata = { title: "El gran ojo del carrito · Panel" };
export const dynamic = "force-dynamic";

function ago(date: Date, now: number): string {
  const mins = Math.max(0, Math.floor((now - date.getTime()) / 60000));
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `hace ${hours} h`;
  return `hace ${Math.floor(hours / 24)} días`;
}

function shortDate(date: Date): string {
  return new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

type Row = {
  email: string;
  products: string;
  lastAt: Date | null;
  status: string;
  tone: "ok" | "wait" | "off";
  bought: boolean;
};

export default async function CartEyePage() {
  const now = Date.now();
  const [enabled, cartItems, reminders] = await Promise.all([
    getRemindersEnabled(),
    safeQuery(() => prisma.cartItem.findMany({ orderBy: { addedAt: "desc" }, take: 800 })),
    safeQuery(() => prisma.cartReminder.findMany({ orderBy: { createdAt: "desc" }, take: 300 })),
  ]);

  const productIds = Array.from(new Set(cartItems.map((c) => c.productId)));
  const products = productIds.length
    ? await safeQuery(() => prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, title: true } }))
    : [];
  const titleById = new Map(products.map((p) => [p.id, p.title]));

  const codeIds = reminders.map((r) => r.codeId).filter((v): v is string => Boolean(v));
  const usedRows = codeIds.length
    ? await safeQuery(() => prisma.codeRedemption.findMany({ where: { codeId: { in: codeIds }, status: "paid" }, select: { codeId: true } }))
    : [];
  const usedCodes = new Set(usedRows.map((r) => r.codeId));

  const emails = Array.from(new Set([...cartItems.map((c) => c.email.toLowerCase()), ...reminders.map((r) => r.email)]));
  const orders = emails.length
    ? await safeQuery(() => prisma.cartOrder.findMany({ where: { email: { in: emails }, status: "paid" }, select: { email: true, paidAt: true } }))
    : [];

  const cartByEmail = new Map<string, { titles: string[]; last: Date }>();
  for (const item of cartItems) {
    const key = item.email.toLowerCase();
    const entry = cartByEmail.get(key) ?? { titles: [], last: item.addedAt };
    entry.titles.push(titleById.get(item.productId) ?? "Producto que ya no está");
    if (item.addedAt > entry.last) entry.last = item.addedAt;
    cartByEmail.set(key, entry);
  }
  const reminderByEmail = new Map(reminders.map((r) => [r.email, r]));

  const rows: Row[] = emails.map((email) => {
    const cart = cartByEmail.get(email);
    const rem = reminderByEmail.get(email);
    const bought = Boolean(rem?.step1SentAt && orders.some((o) => o.email.toLowerCase() === email && o.paidAt && o.paidAt >= (rem.step1SentAt as Date)));
    let status = "";
    let tone: Row["tone"] = "wait";
    if (rem?.optedOutAt) {
      status = "Pidió no recibir recordatorios";
      tone = "off";
    } else if (rem?.step2SentAt) {
      const used = rem.codeId ? usedCodes.has(rem.codeId) : false;
      status = `Código ${rem.code} (${REMINDER_CODE_PCT} %) enviado ${shortDate(rem.step2SentAt)} · ${used ? "¡lo usó!" : "todavía no lo usó"}`;
      tone = used ? "ok" : "wait";
    } else if (rem?.step2Skipped) {
      status = `Recordatorio 1 enviado ${rem.step1SentAt ? shortDate(rem.step1SentAt) : ""} · sin código: ${rem.step2Skipped}`;
      tone = "off";
    } else if (rem?.step1SentAt) {
      status = `Recordatorio 1 enviado ${shortDate(rem.step1SentAt)} · el código sale a los ${REMINDER_SECOND_DAYS} días si no compra`;
    } else if (cart) {
      const hours = (now - cart.last.getTime()) / 3600000;
      status = hours >= REMINDER_FIRST_HOURS ? "Le toca el recordatorio 1 en el próximo envío" : `Esperando ${REMINDER_FIRST_HOURS} h para el recordatorio 1`;
    }
    if (bought) {
      status = `¡Compró después del recordatorio! · ${status}`;
      tone = "ok";
    }
    return {
      email,
      products: cart ? cart.titles.join(" · ") : rem?.cartSummary || "(carrito vacío)",
      lastAt: cart?.last ?? rem?.step1SentAt ?? null,
      status,
      tone,
      bought,
    };
  });
  rows.sort((a, b) => (b.lastAt?.getTime() ?? 0) - (a.lastAt?.getTime() ?? 0));

  const withCart = cartByEmail.size;
  const sent1 = reminders.filter((r) => r.step1SentAt).length;
  const sent2 = reminders.filter((r) => r.step2SentAt).length;
  const used = reminders.filter((r) => r.codeId && usedCodes.has(r.codeId)).length;
  const boughtCount = rows.filter((r) => r.bought).length;

  const stat = (n: number, label: string) => (
    <div className="rounded-xl border border-gold/20 bg-noir-surface/50 p-4 text-center">
      <p className="font-display text-3xl text-gold-pale">{n}</p>
      <p className="mt-1 font-ui text-xs text-gold-pale/70">{label}</p>
    </div>
  );

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-3xl text-gold-pale">👀 El gran ojo del carrito</h1>
        <p className="mt-2 max-w-3xl font-body text-lg text-gold-pale/85">
          Aquí ves quién dejó productos en el carrito y qué correos recibió. Los recordatorios salen solos, una vez al día. A cada persona se le escribe como
          máximo dos veces: un recordatorio amable a las {REMINDER_FIRST_HOURS} horas y, a los {REMINDER_SECOND_DAYS} días, un código personal del {REMINDER_CODE_PCT} % que vence a los{" "}
          {REMINDER_CODE_DAYS} días. El código no se envía si hay una promoción vigente, si ya tiene descuento de miembro o si el carrito vale menos de USD {REMINDER_MIN_USD}.
          Cada código creado queda en «Códigos de descuento» con la nota «Carrito abandonado».
        </p>
      </header>

      <CartEyeControls enabled={enabled} />

      <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stat(withCart, "Carritos con productos")}
        {stat(sent1, "Recordatorios 1 enviados")}
        {stat(sent2, "Códigos enviados")}
        {stat(used, "Códigos usados")}
        {stat(boughtCount, "Compraron después")}
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl text-gold-pale">Carritos y recordatorios</h2>
        {rows.length === 0 ? (
          <p className="font-body text-gold-pale/70">Todavía no hay carritos guardados. Aparecen cuando alguien ingresa con su correo y agrega algo al carrito.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gold/20">
            <table className="w-full min-w-[720px] text-left font-ui text-sm">
              <thead className="bg-noir-surface/80 text-xs uppercase tracking-wide text-gold-pale/70">
                <tr>
                  <th className="px-3 py-2">Correo</th>
                  <th className="px-3 py-2">Productos</th>
                  <th className="px-3 py-2">Último movimiento</th>
                  <th className="px-3 py-2">Estado</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 150).map((r) => (
                  <tr key={r.email} className="border-t border-gold/10 align-top">
                    <td className="px-3 py-2 text-gold-pale">{r.email}</td>
                    <td className="px-3 py-2 text-gold-pale/80">{r.products}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-gold-pale/70">{r.lastAt ? ago(r.lastAt, now) : "—"}</td>
                    <td className={`px-3 py-2 ${r.tone === "ok" ? "text-green-300" : r.tone === "off" ? "text-gold-pale/55" : "text-gold-pale/85"}`}>{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
