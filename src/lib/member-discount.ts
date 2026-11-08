// Descuentos para miembros: se definen en cada plan de membresía (Admin › Planes) y se aplican solos
// cuando una persona con la sesión iniciada y una membresía activa compra en la tienda o pide una lectura.
//
// Siempre se calcula sobre el precio de lista en dólares. Lo que cambia después es solo la conversión a
// pesos (dólar del día), que se hace igual que para cualquier otro precio.

import { prisma } from "./prisma";
import { hasActiveMembership } from "./membership";
import { cleanDiscountPct, type MemberDiscountView } from "./discount-math";

export { cleanDiscountPct, discountedArs, discountedUsd, type MemberDiscountView } from "./discount-math";

export type MemberDiscounts = {
  loggedIn: boolean;
  isMember: boolean;
  /** Descuento que recibe esta persona en la tienda (0 si no es miembro). */
  storePct: number;
  /** Descuento que recibe esta persona en lecturas (0 si no es miembro). */
  readingsPct: number;
  /** Descuento más alto configurado en la tienda por algún plan: sirve para el aviso a quien no es miembro. */
  offerStorePct: number;
  /** Descuento más alto configurado en lecturas por algún plan. */
  offerReadingsPct: number;
};

const NONE: MemberDiscounts = {
  loggedIn: false,
  isMember: false,
  storePct: 0,
  readingsPct: 0,
  offerStorePct: 0,
  offerReadingsPct: 0,
};

/**
 * Descuentos que le corresponden a esta persona y los que se ofrecen a los miembros.
 * Nunca lanza error: si algo falla, devuelve «sin descuento» y el precio de lista se cobra igual.
 */
export async function getMemberDiscounts(email?: string | null): Promise<MemberDiscounts> {
  try {
    const plans = await prisma.membershipPlan.findMany({
      select: { storeDiscountPct: true, readingsDiscountPct: true },
    });
    const offerStorePct = Math.max(0, ...plans.map((p) => cleanDiscountPct(p.storeDiscountPct)));
    const offerReadingsPct = Math.max(0, ...plans.map((p) => cleanDiscountPct(p.readingsDiscountPct)));
    if (!email) return { ...NONE, offerStorePct, offerReadingsPct };

    const base = { ...NONE, loggedIn: true, offerStorePct, offerReadingsPct };
    if (!(await hasActiveMembership(email))) return base;

    const sub = await prisma.subscription.findUnique({
      where: { email },
      include: { plan: { select: { storeDiscountPct: true, readingsDiscountPct: true } } },
    });
    return {
      ...base,
      isMember: true,
      storePct: cleanDiscountPct(sub?.plan?.storeDiscountPct),
      readingsPct: cleanDiscountPct(sub?.plan?.readingsDiscountPct),
    };
  } catch (error) {
    console.error("No se pudieron calcular los descuentos de miembros:", error);
    return NONE;
  }
}

/** Resumen para mostrar en la tienda: qué descuento se ofrece y si esta persona ya lo recibe. */
export function storeDiscountView(d: MemberDiscounts): MemberDiscountView {
  return { pct: d.isMember ? d.storePct : d.offerStorePct, loggedIn: d.loggedIn, isMember: d.isMember };
}

/** Resumen para mostrar en lecturas. */
export function readingsDiscountView(d: MemberDiscounts): MemberDiscountView {
  return { pct: d.isMember ? d.readingsPct : d.offerReadingsPct, loggedIn: d.loggedIn, isMember: d.isMember };
}
