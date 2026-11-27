"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type DiscountOption = { id: string; name: string; percent: number; statusText: string };

/**
 * Elige qué descuento de campaña lleva este producto (se crean en Admin › Campañas).
 * Se guarda aparte del resto del formulario, con su propio botón.
 */
export function ProductDiscountSelect({
  productId,
  currentDiscountId,
  options,
  isDesign,
}: {
  productId: string;
  currentDiscountId: string | null;
  options: DiscountOption[];
  isDesign: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(currentDiscountId ?? "");
  const [saved, setSaved] = useState(currentDiscountId ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/discounts/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, discountId: value || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo guardar.");
      setSaved(value);
      setNotice(value ? "Descuento asignado." : "Descuento quitado: el producto vuelve a su precio de lista.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mb-8 rounded-xl border border-gold/25 bg-noir-surface/40 p-5">
      <h2 className="font-display text-lg text-gold-pale">Descuento de campaña</h2>
      <p className="mt-1 font-ui text-xs text-gold-dim">
        Elige un descuento (Black Friday, Navidad…) para este producto. Se aplica solo al PDF de la tienda, nunca a Amazon, y el precio
        que cargaste abajo no se modifica. {isDesign ? "Si no eliges uno, este diseño usa el de su colección." : ""}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <select
          aria-label="Descuento de campaña"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setNotice("");
          }}
          className="min-w-[16rem] rounded-lg border border-gold/25 bg-transparent px-4 py-2.5 font-ui text-sm text-gold-pale focus:border-gold focus:outline-none"
        >
          <option value="">{isDesign ? "Ninguno propio (usa el de la colección)" : "Sin descuento"}</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name} · {o.percent}% ({o.statusText})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={save}
          disabled={saving || value === saved}
          className="focus-ring rounded-full bg-gold px-5 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg hover:bg-gold-bright disabled:opacity-50"
        >
          {saving ? "Guardando…" : "Guardar descuento"}
        </button>
        {options.length === 0 && (
          <span className="font-ui text-xs text-gold-dim">Todavía no hay descuentos: créalos en Campañas.</span>
        )}
      </div>
      {error && <p role="alert" className="mt-3 font-ui text-sm text-wine-bright">{error}</p>}
      {notice && <p role="status" className="mt-3 font-ui text-sm text-green-300">{notice}</p>}
    </section>
  );
}
