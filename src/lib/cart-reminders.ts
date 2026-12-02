// «El gran ojo del carrito»: recordatorios a quien dejó productos en el carrito.
//
// Reglas (todas se comprueban acá, en el servidor):
//  - Correo 1 (recordatorio amable, sin código): 24 horas después de que la persona dejó su carrito.
//  - Correo 2 (código de descuento personal): unos días después del primero, solo si sigue sin comprar.
//  - NO se manda código si en el carrito hay una promoción vigente (Black Friday, Navidad…), si la persona ya tiene
//    descuento de miembro o si el carrito vale menos de USD 20. En esos casos no se manda el segundo correo.
//  - A cada persona se le escribe como máximo dos veces en total, y nunca si se dio de baja.
//  - Todo arranca APAGADO: se enciende desde el panel (Admin › El gran ojo del carrito).

import { prisma, safeQuery } from "@/lib/prisma";
import { resolveCart } from "@/lib/cart";
import { cleanPersonName } from "@/lib/product-sample";
import { createUniqueCodeString } from "@/lib/discount-codes";
import { getPageState } from "@/lib/page-visibility";
import { getSiteUrl } from "@/lib/newsletter";
import { CONTACT_EMAIL } from "@/lib/site";
import type { CartLineView } from "@/lib/cart-shared";

/** Porcentaje del código del segundo correo. */
export const REMINDER_CODE_PCT = 5;
/** Días que dura el código desde que se envía. */
export const REMINDER_CODE_DAYS = 7;
/** Importe mínimo del carrito (USD) para poder enviar un código. */
export const REMINDER_MIN_USD = 20;
/** Horas que pasan entre dejar el carrito y el primer correo. */
export const REMINDER_FIRST_HOURS = 24;
/** Días que pasan entre el primer y el segundo correo. */
export const REMINDER_SECOND_DAYS = 3;
/** Si el segundo correo estuvo esperando que termine una promoción más de estos días, se descarta. */
export const REMINDER_MAX_WAIT_DAYS = 10;
/** Carritos más viejos que esto no reciben recordatorio (para no escribir de golpe a carritos olvidados hace mucho). */
export const REMINDER_MAX_CART_AGE_DAYS = 14;

const SETTING_KEY = "cart_reminders_enabled";
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MAX_PER_RUN = 30;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/* ------------------------------ Interruptor ------------------------------ */

export async function getRemindersEnabled(): Promise<boolean> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: SETTING_KEY } }));
    return row?.value === "true";
  } catch {
    return false;
  }
}

export async function setRemindersEnabled(enabled: boolean): Promise<void> {
  const value = enabled ? "true" : "false";
  await prisma.siteSetting.upsert({ where: { key: SETTING_KEY }, update: { value }, create: { key: SETTING_KEY, value } });
}

/* ------------------------------ Decisión ------------------------------ */

export type Step2Decision = { send: true } | { send: false; reason: string; wait: boolean };

/**
 * ¿Corresponde enviar el código? `wait` = true significa «todavía no, vuelve a mirar mañana» (por ejemplo, mientras
 * dura una promoción); `wait` = false significa que no se enviará nunca.
 */
export function decideStep2(lines: CartLineView[], totalUsd: number): Step2Decision {
  const payable = lines.filter((l) => l.status === "ok");
  if (payable.length === 0) return { send: false, reason: "Compró los productos o vació el carrito", wait: false };
  if (payable.some((l) => l.memberPct > 0)) return { send: false, reason: "Ya tiene descuento de miembro", wait: false };
  if (payable.some((l) => l.campaign)) return { send: false, reason: "Hay una promoción vigente en su carrito", wait: true };
  if (totalUsd < REMINDER_MIN_USD) return { send: false, reason: `Carrito menor a USD ${REMINDER_MIN_USD}`, wait: false };
  return { send: true };
}

/* ------------------------------ Correos ------------------------------ */

export type ReminderItem = { title: string; priceUsd: number };
export type ReminderEmail = { subject: string; html: string; text: string; headers: Record<string, string> };

function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function money(n: number): string {
  return `USD ${n.toFixed(2).replace(/\.00$/, "")}`;
}

function cartUrl(): string {
  return `${getSiteUrl()}/carrito`;
}

function optOutPageUrl(token: string): string {
  return `${getSiteUrl()}/recordatorio-baja?token=${encodeURIComponent(token)}`;
}

function optOutOneClickUrl(token: string): string {
  return `${getSiteUrl()}/api/carrito/recordatorio-baja?token=${encodeURIComponent(token)}`;
}

function headersFor(token: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${optOutOneClickUrl(token)}>, <${optOutPageUrl(token)}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

function hello(name?: string | null): string {
  const clean = cleanPersonName(name ?? "");
  return clean ? `Hola, ${esc(clean)}:` : "Hola:";
}

function itemsHtml(items: ReminderItem[]): string {
  const rows = items
    .map(
      (i) =>
        `<tr><td style="padding:10px 0;border-bottom:1px solid #EADFC5;font-size:15px;color:#1A1326"><strong>${esc(i.title)}</strong><br><span style="font-size:12px;color:#7A7360">PDF descargable</span></td><td align="right" style="padding:10px 0 10px 12px;border-bottom:1px solid #EADFC5;font-size:15px;color:#1A1326;white-space:nowrap">${money(i.priceUsd)}</td></tr>`
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF5EA;border:1px solid #EADFC5;border-radius:10px;margin:16px 0;padding:4px 16px"><tbody>${rows}</tbody></table>`;
}

function buttonHtml(url: string, label: string): string {
  return `<p style="text-align:center;margin:22px 0"><a href="${esc(url)}" style="display:inline-block;background:#B5502B;color:#FFFFFF;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 30px;border-radius:8px">${esc(label)}</a></p>`;
}

function para(html: string): string {
  return `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#1A1326">${html}</p>`;
}

function wrap(body: string, token: string): string {
  const site = getSiteUrl();
  return `<!doctype html>
<html lang="es">
<body style="margin:0;padding:0;background:#F6F1FA;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F1FA;padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:12px;overflow:hidden">
        <tr><td style="background:#1A1326;padding:24px;text-align:center">
          <a href="${site}" style="font-family:Arial,Helvetica,sans-serif;font-size:22px;letter-spacing:4px;color:#E8D5A0;text-decoration:none">ZODIAC NOIR</a>
          <div style="font-size:11px;letter-spacing:1px;color:#A99A78;margin-top:6px">Astrología revisada, escrita por personas</div>
        </td></tr>
        <tr><td style="padding:32px 28px;font-family:Arial,Helvetica,sans-serif">${body}</td></tr>
        <tr><td style="padding:20px 28px;background:#FAF7FD;border-top:1px solid #E6DDF0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6B5E80;text-align:center">
          Recibes este correo porque ingresaste a zodiacnoirweb.com y dejaste productos en tu carrito.<br>
          <a href="${optOutPageUrl(token)}" style="color:#8A733B;text-decoration:underline">No quiero más recordatorios</a><br>
          <a href="${site}" style="color:#6B5E80">zodiacnoirweb.com</a> · ${CONTACT_EMAIL}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function plainItems(items: ReminderItem[]): string {
  return items.map((i) => `· ${i.title} — ${money(i.priceUsd)}`).join("\n");
}

function plainFooter(token: string): string {
  return `\n\n—\nZodiac Noir · ${getSiteUrl()}\nPara no recibir más recordatorios del carrito: ${optOutPageUrl(token)}`;
}

/** Correo 1: recordatorio amable (sin código). */
export function buildReminderEmail1(opts: { name?: string | null; items: ReminderItem[]; token: string }): ReminderEmail {
  const { name, items, token } = opts;
  const clean = cleanPersonName(name ?? "");
  const body =
    para(hello(name)) +
    para("Pasaste por la tienda de Zodiac Noir y dejaste esto en tu carrito. Lo guardamos para ti, por si el día se te llenó de cosas:") +
    itemsHtml(items) +
    para(
      "No hay apuro. Cada material está pensado para acompañarte a conocerte mejor, desde una mirada humanista y arquetípica, con arteterapia para llevarlo a las manos. Si sientes que es el momento, tu carrito está tal como lo dejaste:"
    ) +
    buttonHtml(cartUrl(), "Volver a mi carrito") +
    para("Un abrazo,<br>Zodiac Noir");
  const text =
    `${clean ? `Hola, ${clean}:` : "Hola:"}\n\nPasaste por la tienda de Zodiac Noir y dejaste esto en tu carrito. Lo guardamos para ti, por si el día se te llenó de cosas:\n\n${plainItems(items)}\n\nNo hay apuro. Si sientes que es el momento, tu carrito está tal como lo dejaste:\n${cartUrl()}\n\nUn abrazo,\nZodiac Noir` +
    plainFooter(token);
  return {
    subject: `Zodiac Noir | Dejaste algo esperándote${clean ? `, ${clean}` : ""}`,
    html: wrap(body, token),
    text,
    headers: headersFor(token),
  };
}

/** Correo 2: código de descuento personal, de un solo uso. */
export function buildReminderEmail2(opts: {
  name?: string | null;
  items: ReminderItem[];
  code: string;
  pct: number;
  validUntil: Date;
  token: string;
}): ReminderEmail {
  const { name, items, code, pct, validUntil, token } = opts;
  const clean = cleanPersonName(name ?? "");
  const until = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric", month: "long" }).format(validUntil);
  const codeBox = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0"><tr><td align="center" style="border:2px dashed #B5502B;border-radius:12px;background:#FFF7EF;padding:18px">
    <div style="font-size:13px;color:#7A7360">Tu código personal</div>
    <div style="font-size:30px;font-weight:bold;letter-spacing:6px;color:#B5502B;margin:6px 0">${esc(code)}</div>
    <div style="font-size:12px;color:#7A7360">${pct} % sobre tu carrito · se usa una sola vez · vence el ${esc(until)}</div>
  </td></tr></table>`;
  const body =
    para(hello(name)) +
    para(`Tu carrito sigue esperándote, y queremos acompañarte con un pequeño gesto: un <strong>${pct} % de descuento</strong> en tu compra, creado para ti.`) +
    itemsHtml(items) +
    codeBox +
    para("Al pagar, escríbelo en el campo «Código de descuento» del carrito. Aquí tienes el acceso directo:") +
    buttonHtml(cartUrl(), "Ir a mi carrito") +
    para("Este es nuestro último recordatorio: no te escribiremos más por esto. Y si algo te frenó, puedes responder este correo; lo leemos nosotros.") +
    para("Gracias por estar,<br>Zodiac Noir");
  const text =
    `${clean ? `Hola, ${clean}:` : "Hola:"}\n\nTu carrito sigue esperándote, y queremos acompañarte con un pequeño gesto: un ${pct} % de descuento en tu compra, creado para ti.\n\n${plainItems(items)}\n\nTu código personal: ${code}\n(${pct} % sobre tu carrito, se usa una sola vez, vence el ${until})\n\nAl pagar, escríbelo en el campo «Código de descuento» del carrito:\n${cartUrl()}\n\nEste es nuestro último recordatorio: no te escribiremos más por esto. Si algo te frenó, puedes responder este correo.\n\nGracias por estar,\nZodiac Noir` +
    plainFooter(token);
  return { subject: "Zodiac Noir | Un pequeño regalo para tu carrito", html: wrap(body, token), text, headers: headersFor(token) };
}

/* ------------------------------ Envío automático ------------------------------ */

function buenosAiresHour(date: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", hour12: false }).format(date)) % 24;
}

function fromAddress(): string {
  return process.env.NEWSLETTER_FROM || "Zodiac Noir <onboarding@resend.dev>";
}

function toItems(lines: CartLineView[]): ReminderItem[] {
  return lines.filter((l) => l.status === "ok").map((l) => ({ title: l.title, priceUsd: l.unitUsd }));
}

async function personName(email: string): Promise<string | null> {
  const user = await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { name: true } });
  return user?.name ?? null;
}

async function isUnsubscribed(email: string): Promise<boolean> {
  const sub = await prisma.subscriber.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { unsubscribedAt: true } });
  return Boolean(sub?.unsubscribedAt);
}

async function cartIdsOf(email: string): Promise<{ ids: string[]; cartEmail: string }> {
  const rows = await prisma.cartItem.findMany({
    where: { email: { equals: email, mode: "insensitive" } },
    orderBy: { addedAt: "asc" },
    select: { email: true, productId: true },
  });
  return { ids: rows.map((r) => r.productId), cartEmail: rows[0]?.email ?? email };
}

export type RunResult = { ok: boolean; skipped?: string; step1: number; step2: number; discarded: number };

export async function runCartReminders(now: Date = new Date()): Promise<RunResult> {
  const result: RunResult = { ok: true, step1: 0, step2: 0, discarded: 0 };
  if (!process.env.RESEND_API_KEY) return { ...result, skipped: "sin RESEND_API_KEY" };
  if (!(await getRemindersEnabled())) return { ...result, skipped: "apagado en el panel" };
  const hour = buenosAiresHour(now);
  if (hour < 9 || hour > 20) return { ...result, skipped: "fuera de horario" };
  // Si el carrito todavía no está abierto al público, el botón del correo no llevaría a ningún lado.
  const cartPage = await getPageState("carrito");
  if (!cartPage.live) return { ...result, skipped: "el carrito no está abierto al público" };

  const { Resend } = await import("resend");
  const resend = new Resend(process.env.RESEND_API_KEY);
  let budget = MAX_PER_RUN;

  /* ---- Correo 1 ---- */
  const newest = new Date(now.getTime() - REMINDER_FIRST_HOURS * HOUR_MS);
  const oldest = new Date(now.getTime() - REMINDER_MAX_CART_AGE_DAYS * DAY_MS);
  const groups = await prisma.cartItem.groupBy({
    by: ["email"],
    _max: { addedAt: true },
    having: { addedAt: { _max: { lte: newest, gte: oldest } } },
    orderBy: { _max: { addedAt: "asc" } },
    take: 200,
  });
  const already = groups.length
    ? await prisma.cartReminder.findMany({ where: { email: { in: groups.map((g) => g.email.toLowerCase()) } }, select: { email: true } })
    : [];
  const alreadySet = new Set(already.map((r) => r.email));

  for (const g of groups) {
    if (budget <= 0) break;
    const email = g.email.toLowerCase();
    if (alreadySet.has(email)) continue;
    if (await isUnsubscribed(email)) continue;

    const { ids, cartEmail } = await cartIdsOf(email);
    const { summary } = await resolveCart(ids, { email: cartEmail });
    const items = toItems(summary.lines);
    if (items.length === 0) continue; // ya compró todo lo que dejó

    let reminderId: string;
    let token: string;
    try {
      const row = await prisma.cartReminder.create({
        data: {
          email,
          cartSummary: items.map((i) => i.title).join(" · ").slice(0, 400),
          totalUsd: summary.totalUsd,
          step1SentAt: now,
        },
      });
      reminderId = row.id;
      token = row.optOutToken;
    } catch {
      continue; // otra ejecución ya lo reservó
    }

    try {
      const mail = buildReminderEmail1({ name: await personName(email), items, token });
      const { error } = await resend.emails.send({
        from: fromAddress(),
        to: cartEmail,
        replyTo: CONTACT_EMAIL,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: mail.headers,
      });
      if (error) throw new Error(error.message);
      result.step1 += 1;
      budget -= 1;
    } catch (err) {
      console.error("Error enviando el recordatorio 1 del carrito:", err);
      await prisma.cartReminder.deleteMany({ where: { id: reminderId } });
    }
    await sleep(600); // Resend permite 2 envíos por segundo
  }

  /* ---- Correo 2 ---- */
  const due = await prisma.cartReminder.findMany({
    where: {
      step1SentAt: { lte: new Date(now.getTime() - REMINDER_SECOND_DAYS * DAY_MS) },
      step2SentAt: null,
      step2Skipped: null,
      optedOutAt: null,
    },
    orderBy: { step1SentAt: "asc" },
    take: 60,
  });

  for (const row of due) {
    if (budget <= 0) break;
    const discard = async (reason: string) => {
      await prisma.cartReminder.updateMany({ where: { id: row.id, step2SentAt: null, step2Skipped: null }, data: { step2Skipped: reason } });
      result.discarded += 1;
    };

    if (await isUnsubscribed(row.email)) {
      await discard("Se dio de baja del boletín");
      continue;
    }
    const { ids, cartEmail } = await cartIdsOf(row.email);
    const { summary } = await resolveCart(ids, { email: cartEmail });
    const decision = decideStep2(summary.lines, summary.totalUsd);
    if (!decision.send) {
      const waited = now.getTime() - (row.step1SentAt?.getTime() ?? now.getTime());
      if (decision.wait && waited < REMINDER_MAX_WAIT_DAYS * DAY_MS) continue; // se vuelve a mirar mañana
      await discard(decision.reason);
      continue;
    }

    // Se crea el código y se reserva el envío antes de mandar el correo.
    const validUntil = new Date(now.getTime() + REMINDER_CODE_DAYS * DAY_MS);
    let codeId = "";
    let code = "";
    try {
      code = await createUniqueCodeString();
      const created = await prisma.discountCode.create({
        data: {
          code,
          percent: REMINDER_CODE_PCT,
          maxUses: 1,
          onePerPerson: true,
          endsAt: validUntil,
          note: `Carrito abandonado · ${row.email}`,
        },
      });
      codeId = created.id;
    } catch (err) {
      console.error("No se pudo crear el código del recordatorio:", err);
      continue;
    }
    const claim = await prisma.cartReminder.updateMany({
      where: { id: row.id, step2SentAt: null, step2Skipped: null },
      data: { step2SentAt: now, codeId, code, totalUsd: summary.totalUsd },
    });
    if (claim.count !== 1) {
      await prisma.discountCode.deleteMany({ where: { id: codeId } });
      continue;
    }

    try {
      const mail = buildReminderEmail2({
        name: await personName(row.email),
        items: toItems(summary.lines),
        code,
        pct: REMINDER_CODE_PCT,
        validUntil,
        token: row.optOutToken,
      });
      const { error } = await resend.emails.send({
        from: fromAddress(),
        to: cartEmail,
        replyTo: CONTACT_EMAIL,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: mail.headers,
      });
      if (error) throw new Error(error.message);
      result.step2 += 1;
      budget -= 1;
    } catch (err) {
      console.error("Error enviando el recordatorio 2 del carrito:", err);
      await prisma.cartReminder.updateMany({ where: { id: row.id, step2SentAt: now }, data: { step2SentAt: null, codeId: null, code: null } });
      await prisma.discountCode.deleteMany({ where: { id: codeId } });
    }
    await sleep(600);
  }

  return result;
}
