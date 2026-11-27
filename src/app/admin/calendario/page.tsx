import { prisma, safeQuery } from "@/lib/prisma";
import { eventState, getDefaultRules } from "@/lib/campaign-event";
import { CampaignCalendar, type CalendarEvent, type CategoryOption } from "@/components/admin/CampaignCalendar";

export const metadata = { title: "Calendario de campañas · Panel" };
export const dynamic = "force-dynamic";

export default async function AdminCalendarPage() {
  const now = new Date();
  // Se muestran los eventos que no terminaron hace más de dos semanas.
  const since = new Date(now.getTime() - 14 * 86400000);
  const [eventRows, categoryRows, defaults] = await Promise.all([
    safeQuery(() =>
      prisma.campaignEvent.findMany({
        where: { endsAt: { gte: since } },
        orderBy: { startsAt: "asc" },
        include: { rules: { select: { categoryId: true, percent: true } } },
      })
    ),
    safeQuery(() => prisma.storeCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, parentId: true } })),
    getDefaultRules(),
  ]);

  const nameById = new Map(categoryRows.map((c) => [c.id, c]));
  const labelOf = (id: string): string => {
    const row = nameById.get(id);
    if (!row) return "";
    const parent = row.parentId ? nameById.get(row.parentId) : null;
    return parent ? `${parent.name} › ${row.name}` : row.name;
  };
  // Primero las categorías principales y debajo sus subcategorías.
  const top = categoryRows.filter((c) => !c.parentId);
  const ordered = top.flatMap((c) => [c, ...categoryRows.filter((child) => child.parentId === c.id)]);
  const orphans = categoryRows.filter((c) => c.parentId && !nameById.has(c.parentId));
  const categories: CategoryOption[] = [...ordered, ...orphans].map((c) => ({ id: c.id, label: labelOf(c.id) }));

  const events: CalendarEvent[] = eventRows.map((e) => ({
    id: e.id,
    name: e.name,
    themeId: e.themeId,
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt.toISOString(),
    armed: e.armed,
    headline: e.headline,
    subline: e.subline,
    state: eventState(e, now),
    rules: e.rules,
  }));

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-display text-3xl text-gold-pale">Calendario de campañas</h1>
        <p className="mt-2 max-w-3xl font-body text-lg text-gold-pale/85">
          Aquí automatizas las ofertas de temporada. Eliges cuánto descuento lleva cada categoría, marcas la casilla de cada evento una semana antes
          y listo: se enciende solo la plantilla de diseño, el banner (sin subir ninguna imagen) y los descuentos, y se apagan solos al terminar.
        </p>
        <p className="mt-2 max-w-3xl font-ui text-sm text-gold-dim">
          Mientras hay un evento encendido, manda su plantilla y su banner automático. Cuando no hay ninguno, vuelve a verse lo que dejaste en Campañas.
        </p>
      </header>
      <CampaignCalendar events={events} defaults={defaults} categories={categories} />
    </div>
  );
}
