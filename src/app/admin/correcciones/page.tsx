import { TextFixesPanel } from "@/components/admin/TextFixesPanel";

export const dynamic = "force-dynamic";

export default function AdminTextFixesPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-3xl text-gold-pale">Corregir textos</h1>
        <p className="mt-1 font-ui text-sm text-gold-dim">
          Arregla de una vez las erratas y los textos repetidos que están guardados en lecturas, productos y membresías.
        </p>
      </div>
      <TextFixesPanel />
    </div>
  );
}
