import { prisma, safeQuery } from "@/lib/prisma";
import { codeAvailability } from "@/lib/discount-code-shared";
import { getArticleCodeBannerSetting } from "@/lib/article-code-banner";
import { CodesManager, type CodeItem } from "@/components/admin/CodesManager";

export const metadata = { title: "Códigos de descuento · Panel" };
export const dynamic = "force-dynamic";

export default async function AdminCodesPage() {
  const [rows, paid, banner] = await Promise.all([
    safeQuery(() => prisma.discountCode.findMany({ orderBy: { createdAt: "desc" } })),
    safeQuery(() => prisma.codeRedemption.groupBy({ by: ["codeId"], where: { status: "paid" }, _count: { _all: true } })),
    getArticleCodeBannerSetting(),
  ]);
  const paidByCode = new Map(paid.map((p) => [p.codeId, p._count._all]));

  const codes: CodeItem[] = rows.map((c) => ({
    id: c.id,
    code: c.code,
    percent: c.percent,
    active: c.active,
    startsAt: c.startsAt ? c.startsAt.toISOString() : null,
    endsAt: c.endsAt ? c.endsAt.toISOString() : null,
    maxUses: c.maxUses,
    usedCount: c.usedCount,
    paidCount: paidByCode.get(c.id) ?? 0,
    onePerPerson: c.onePerPerson,
    note: c.note,
    status: codeAvailability(c),
  }));

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-display text-3xl text-gold-pale">Códigos de descuento</h1>
        <p className="mt-2 max-w-3xl font-body text-lg text-gold-pale/85">
          Crea códigos cortos (por ejemplo K7M2QX) que la persona escribe al pagar. Valen para todos los PDF descargables de la tienda con precio en
          dólares y para las lecturas (nunca para compras en Amazon), con Mercado Pago y con PayPal. Se suman al descuento de campaña y al de miembro. Todo se comprueba en el
          servidor y hay un límite de intentos para que nadie pueda adivinar códigos.
        </p>
      </header>
      <CodesManager codes={codes} banner={banner} />
    </div>
  );
}
