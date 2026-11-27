// Códigos de descuento (solo servidor). Todo lo importante se decide acá, nunca en el navegador:
// - el código se valida contra la base de datos (consultas parametrizadas de Prisma: no hay forma de «inyectar» nada),
// - hay un límite de intentos por visitante y otro general, para que nadie pueda probar códigos al azar,
// - todos los fallos devuelven el mismo mensaje, así no se puede averiguar qué códigos existen,
// - el tope de usos se reserva con una sola operación atómica (dos personas a la vez no pueden pasarse del máximo),
// - el precio con descuento lo calcula el servidor al cobrar, igual que los otros descuentos.

import { createHash, randomInt } from "crypto";
import { prisma, safeQuery } from "@/lib/prisma";
import {
  CODE_ALPHABET,
  CODE_GENERATED_LENGTH,
  RESERVATION_HOURS,
  cleanEmailForCode,
  codeAvailability,
  normalizeCode,
} from "@/lib/discount-code-shared";

export * from "@/lib/discount-code-shared";

/* ------------------------------ Generador ------------------------------ */

/** Código al azar con el generador criptográfico del sistema (no se puede predecir). */
export function generateCodeString(length: number = CODE_GENERATED_LENGTH): string {
  let out = "";
  for (let i = 0; i < length; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return out;
}

/** Un código nuevo que todavía no existe en la base. */
export async function createUniqueCodeString(): Promise<string> {
  for (let i = 0; i < 12; i++) {
    const candidate = generateCodeString();
    const exists = await prisma.discountCode.findUnique({ where: { code: candidate }, select: { id: true } });
    if (!exists) return candidate;
  }
  throw new Error("No se pudo generar un código único.");
}

/* ------------------------- Límite de intentos -------------------------- */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS_PER_VISITOR = 8;
const MAX_TRIES_PER_VISITOR = 40;
const MAX_FAILS_GENERAL_PER_HOUR = 300;

/** Identifica al visitante con un hash de su IP (la IP en sí no se guarda). */
export function clientKey(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  const ip = (forwarded.split(",")[0] || req.headers.get("x-real-ip") || "desconocida").trim().slice(0, 64);
  const secret = process.env.NEXTAUTH_SECRET || "zodiac-noir";
  return createHash("sha256").update(`${secret}|${ip}`).digest("hex").slice(0, 32);
}

async function isRateLimited(key: string): Promise<boolean> {
  const since = new Date(Date.now() - WINDOW_MS);
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const [fails, tries, generalFails] = await Promise.all([
    prisma.codeAttempt.count({ where: { key, ok: false, at: { gte: since } } }),
    prisma.codeAttempt.count({ where: { key, at: { gte: since } } }),
    prisma.codeAttempt.count({ where: { ok: false, at: { gte: hourAgo } } }),
  ]);
  return fails >= MAX_FAILS_PER_VISITOR || tries >= MAX_TRIES_PER_VISITOR || generalFails >= MAX_FAILS_GENERAL_PER_HOUR;
}

async function recordAttempt(key: string, ok: boolean): Promise<void> {
  try {
    await prisma.codeAttempt.create({ data: { key, ok } });
    // De vez en cuando se borran los intentos viejos para que la tabla no crezca.
    if (Math.random() < 0.02) {
      await prisma.codeAttempt.deleteMany({ where: { at: { lt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) } } });
    }
  } catch (error) {
    console.error("No se pudo anotar el intento de código:", error);
  }
}

/** Los envíos tienen que venir de nuestra propia página (un sitio ajeno no puede usar el campo del código). */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/* --------------------------- Usos reservados ---------------------------- */

/** Libera un uso reservado (y le devuelve el lugar al código). */
export async function releaseRedemption(id: string): Promise<void> {
  const released = await prisma.codeRedemption.updateMany({
    where: { id, status: "reserved" },
    data: { status: "released", holdKey: null },
  });
  if (released.count !== 1) return;
  const row = await prisma.codeRedemption.findUnique({ where: { id }, select: { codeId: true } });
  if (row) {
    await prisma.discountCode.updateMany({ where: { id: row.codeId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
  }
}

/** Libera los usos reservados que quedaron sin pagar pasadas unas horas. */
async function sweepStaleReservations(codeId: string): Promise<void> {
  const cutoff = new Date(Date.now() - RESERVATION_HOURS * 60 * 60 * 1000);
  const stale = await prisma.codeRedemption.findMany({
    where: { codeId, status: "reserved", createdAt: { lt: cutoff } },
    select: { id: true },
    take: 200,
  });
  for (const row of stale) await releaseRedemption(row.id);
}

/** Da por pagado un uso. Se llama solo cuando el pago ya fue verificado contra Mercado Pago o PayPal. */
export async function markRedemptionPaid(id: string, expect?: { kind: string; refId: string }): Promise<void> {
  try {
    const row = await prisma.codeRedemption.findUnique({ where: { id } });
    if (!row || row.status === "paid") return;
    if (expect && (row.kind !== expect.kind || row.refId !== expect.refId)) return;
    const paidAt = new Date();
    if (row.status === "reserved") {
      await prisma.codeRedemption.updateMany({ where: { id, status: "reserved" }, data: { status: "paid", paidAt } });
    } else {
      // Se había liberado por demora, pero el pago llegó igual: el uso vuelve a contar.
      const back = await prisma.codeRedemption.updateMany({ where: { id, status: "released" }, data: { status: "paid", paidAt } });
      if (back.count === 1) {
        await prisma.discountCode.update({ where: { id: row.codeId }, data: { usedCount: { increment: 1 } } });
      }
    }
  } catch (error) {
    console.error("No se pudo marcar el uso del código como pagado:", error);
  }
}

/** Igual que markRedemptionPaid, pero buscando por el pedido (lecturas). */
export async function markRedemptionPaidByRef(kind: string, refId: string): Promise<void> {
  try {
    const row = await prisma.codeRedemption.findFirst({
      where: { kind, refId, status: { in: ["reserved", "released"] } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (row) await markRedemptionPaid(row.id, { kind, refId });
  } catch (error) {
    console.error("No se pudo marcar el uso del código como pagado:", error);
  }
}

/* ------------------------- Comprobar y reservar ------------------------- */

export type CheckResult =
  | { ok: true; codeId: string; code: string; pct: number; email: string | null }
  | { ok: false; limited: boolean };

/**
 * Comprueba un código escrito por una persona. No gasta ningún uso: solo dice si es válido y cuánto descuenta.
 * `sessionEmail` es el correo de la sesión iniciada (si la hay) y tiene prioridad sobre el que venga del navegador.
 */
export async function checkCode(
  req: Request,
  rawCode: unknown,
  rawEmail: unknown,
  sessionEmail: string | null
): Promise<CheckResult> {
  const key = clientKey(req);
  if (await isRateLimited(key)) return { ok: false, limited: true };

  const fail = async (): Promise<CheckResult> => {
    await recordAttempt(key, false);
    return { ok: false, limited: false };
  };

  const code = normalizeCode(rawCode);
  if (!code) return fail();

  const row = await safeQuery(() => prisma.discountCode.findUnique({ where: { code } }));
  if (!row) return fail();
  await sweepStaleReservations(row.id);
  const fresh = await prisma.discountCode.findUnique({ where: { id: row.id } });
  if (!fresh || codeAvailability(fresh) !== "active") return fail();

  const email = cleanEmailForCode(sessionEmail) ?? cleanEmailForCode(rawEmail);
  if (fresh.onePerPerson) {
    if (!email) return fail();
    const alreadyPaid = await prisma.codeRedemption.count({ where: { codeId: fresh.id, email, status: "paid" } });
    if (alreadyPaid > 0) return fail();
  }

  await recordAttempt(key, true);
  return { ok: true, codeId: fresh.id, code: fresh.code, pct: fresh.percent, email };
}

export type ReserveResult = { ok: true; redemptionId: string; pct: number } | { ok: false };

/**
 * Reserva un uso del código para un pago que se está por iniciar. Es atómico: si queda un solo uso y dos personas
 * lo piden a la vez, solo una lo consigue. Si la persona ya tenía un pago sin terminar con este código, se lo reemplaza.
 */
export async function reserveCodeUse(params: {
  codeId: string;
  email: string | null;
  kind: "product" | "reading";
  refId: string;
}): Promise<ReserveResult> {
  const { codeId, kind, refId } = params;
  const email = cleanEmailForCode(params.email) ?? "";
  try {
    const code = await prisma.discountCode.findUnique({ where: { id: codeId } });
    if (!code) return { ok: false };
    await sweepStaleReservations(codeId);

    if (code.onePerPerson) {
      if (!email) return { ok: false };
      const mine = await prisma.codeRedemption.findMany({ where: { codeId, email, status: "reserved" }, select: { id: true } });
      for (const row of mine) await releaseRedemption(row.id);
      const paid = await prisma.codeRedemption.count({ where: { codeId, email, status: "paid" } });
      if (paid > 0) return { ok: false };
    }

    const fresh = await prisma.discountCode.findUnique({ where: { id: codeId } });
    if (!fresh || codeAvailability(fresh) !== "active") return { ok: false };

    // Una sola operación en la base: suma el uso solo si todavía hay lugar.
    const claimed = await prisma.discountCode.updateMany({
      where: fresh.maxUses === null ? { id: codeId, active: true } : { id: codeId, active: true, usedCount: { lt: fresh.maxUses } },
      data: { usedCount: { increment: 1 } },
    });
    if (claimed.count !== 1) return { ok: false };

    try {
      const redemption = await prisma.codeRedemption.create({
        data: {
          codeId,
          email,
          kind,
          refId,
          percent: fresh.percent,
          holdKey: fresh.onePerPerson ? `${codeId}:${email}` : null,
        },
      });
      return { ok: true, redemptionId: redemption.id, pct: fresh.percent };
    } catch (error) {
      // Si no se pudo anotar (por ejemplo, la misma persona reservó a la vez desde otra pestaña), se devuelve el lugar.
      await prisma.discountCode.updateMany({ where: { id: codeId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
      console.error("No se pudo reservar el uso del código:", error);
      return { ok: false };
    }
  } catch (error) {
    console.error("Error reservando un código de descuento:", error);
    return { ok: false };
  }
}

/* ----------------------------- Panel (admin) ---------------------------- */

export type CodeInput = {
  code: string | null;
  percent: number;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  onePerPerson: boolean;
  note: string | null;
};

function parseDate(value: unknown): { ok: true; date: Date | null } | { ok: false } {
  if (value === undefined || value === null || value === "") return { ok: true, date: null };
  if (typeof value !== "string") return { ok: false };
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return { ok: false };
  return { ok: true, date: d };
}

/** Revisa lo que manda el panel al crear o editar un código. */
export function parseCodeInput(body: unknown): { ok: true; data: CodeInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "No pudimos leer los datos." };
  const b = body as Record<string, unknown>;

  let code: string | null = null;
  if (typeof b.code === "string" && b.code.trim() !== "") {
    code = normalizeCode(b.code);
    if (!code) return { ok: false, error: "El código debe tener entre 4 y 16 letras o números, sin símbolos ni espacios." };
  }

  const percent = Number(b.percent);
  if (!Number.isInteger(percent) || percent < 1 || percent > 90) {
    return { ok: false, error: "El porcentaje debe ser un número entero entre 1 y 90." };
  }

  const starts = parseDate(b.startsAt);
  const ends = parseDate(b.endsAt);
  if (!starts.ok || !ends.ok) return { ok: false, error: "Alguna de las fechas no es válida." };
  if (starts.date && ends.date && ends.date.getTime() <= starts.date.getTime()) {
    return { ok: false, error: "La fecha de fin tiene que ser posterior a la de inicio." };
  }

  let maxUses: number | null = null;
  if (b.maxUses !== undefined && b.maxUses !== null && b.maxUses !== "") {
    const n = Number(b.maxUses);
    if (!Number.isInteger(n) || n < 1 || n > 100000) return { ok: false, error: "El máximo de usos debe ser un número entero mayor que 0." };
    maxUses = n;
  }

  const note = typeof b.note === "string" ? b.note.trim().slice(0, 120) : "";

  return {
    ok: true,
    data: {
      code,
      percent,
      active: b.active !== false,
      startsAt: starts.date,
      endsAt: ends.date,
      maxUses,
      onePerPerson: b.onePerPerson !== false,
      note: note || null,
    },
  };
}
