import Link from "next/link";
import { loadPriceMaster } from "@/lib/price-master-server";
import { PriceMasterTable } from "@/components/admin/PriceMasterTable";

export const dynamic = "force-dynamic";

export default async function AdminPricesPage() {
  const master = await loadPriceMaster();
  const count = master.rows.filter((row) => row.editable).length;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-gold-pale">Precios de todo, en un solo lugar</h1>
          <p className="mt-1 font-ui text-sm text-gold-dim">
            E-books, imprimibles, lecturas y membresías. Todo en dólares. {count} precios que puedes cambiar desde aquí.
          </p>
        </div>
        <Link
          href="/admin/productos"
          className="focus-ring rounded-full border border-gold/40 px-5 py-2.5 font-ui text-sm uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10"
        >
          Volver a Productos
        </Link>
      </div>

      <PriceMasterTable rows={master.rows} giftPct={master.giftPct} activeEventName={master.activeEventName} />
    </div>
  );
}
