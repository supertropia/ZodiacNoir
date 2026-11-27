"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { formatAdminDate, isoToLocalInput, localInputToIso } from "@/lib/datetime-local";

const inputClass =
  "w-full rounded-lg border border-gold/25 bg-transparent px-4 py-2.5 font-ui text-sm text-gold-pale placeholder:text-gold-dim/60 focus:border-gold focus:outline-none";
const labelClass = "mb-1.5 block font-ui text-xs uppercase tracking-wide text-gold-dim";
const hintClass = "mt-1.5 font-ui text-xs text-gold-dim";
const smallBtn =
  "focus-ring rounded-full border border-gold/40 px-4 py-1.5 font-ui text-xs uppercase tracking-wide text-gold hover:bg-gold/10 disabled:opacity-50";

export type DiscountItem = {
  id: string;
  name: string;
  percent: number;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  /** Estado calculado en el servidor: vigente, programado, vencido o apagado. */
  status: "active" | "scheduled" | "expired" | "off";
  productCount: number;
};

export type ProductItem = {
  id: string;
  title: string;
  /** Nombre del diseño (si es un diseño de una colección). */
  variantLabel: string | null;
  parentId: string | null;
  isCollection: boolean;
  published: boolean;
  priceUsd: number | null;
  discountId: string | null;
};

const STATUS_LABEL: Record<DiscountItem["status"], { text: string; cls: string }> = {
  active: { text: "Vigente ahora", cls: "bg-green-800/40 text-green-300" },
  scheduled: { text: "Programado", cls: "bg-gold/15 text-gold-pale" },
  expired: { text: "Vencido", cls: "bg-gold/10 text-gold-dim" },
  off: { text: "Apagado", cls: "bg-gold/10 text-gold-dim" },
};

type FormState = { id: string | null; name: string; percent: string; active: boolean; startsAt: string; endsAt: string };
const EMPTY_FORM: FormState = { id: null, name: "", percent: "", active: true, startsAt: "", endsAt: "" };

/**
 * Administrar descuentos: se crea un descuento con nombre y porcentaje (Black Friday 30 %), se eligen los productos
 * que lo llevan y listo. El precio del producto nunca se modifica: al terminar la oferta (o apagarla) vuelve solo al de lista.
 */
export function DiscountsManager({ discounts, products }: { discounts: DiscountItem[]; products: ProductItem[] }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const nameById = useMemo(() => new Map(discounts.map((d) => [d.id, d.name])), [discounts]);

  // Productos en el orden en que se muestran: cada colección seguida de sus diseños.
  const ordered = useMemo(() => {
    const designs = new Map<string, ProductItem[]>();
    for (const p of products) {
      if (!p.parentId) continue;
      designs.set(p.parentId, [...(designs.get(p.parentId) ?? []), p]);
    }
    const rows: { item: ProductItem; indent: boolean }[] = [];
    for (const p of products.filter((x) => !x.parentId)) {
      rows.push({ item: p, indent: false });
      for (const d of designs.get(p.id) ?? []) rows.push({ item: d, indent: true });
    }
    return rows;
  }, [products]);

  const run = async (fn: () => Promise<Response>, okMessage: string, after?: () => void) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fn();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo guardar.");
      setNotice(okMessage);
      after?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const body = JSON.stringify({
      name: form.name,
      percent: form.percent,
      active: form.active,
      startsAt: localInputToIso(form.startsAt),
      endsAt: localInputToIso(form.endsAt),
    });
    run(
      () =>
        fetch(form.id ? `/api/admin/discounts/${form.id}` : "/api/admin/discounts", {
          method: form.id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body,
        }),
      form.id ? "Descuento guardado." : "Descuento creado. Ahora elige los productos que lo llevan con «Elegir productos».",
      () => setForm(null)
    );
  };

  const toggleActive = (d: DiscountItem) =>
    run(
      () =>
        fetch(`/api/admin/discounts/${d.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: !d.active }),
        }),
      d.active ? "Descuento apagado: los productos vuelven a su precio de lista." : "Descuento encendido."
    );

  const remove = (d: DiscountItem) => {
    if (!window.confirm(`¿Borrar el descuento «${d.name}»? Los productos que lo tenían vuelven a su precio de lista.`)) return;
    run(() => fetch(`/api/admin/discounts/${d.id}`, { method: "DELETE" }), "Descuento borrado.", () => setOpenId(null));
  };

  const openPicker = (d: DiscountItem) => {
    if (openId === d.id) {
      setOpenId(null);
      return;
    }
    setOpenId(d.id);
    setPicked(new Set(products.filter((p) => p.discountId === d.id).map((p) => p.id)));
  };

  const togglePick = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const sellable = (p: ProductItem) => p.isCollection || Boolean(p.priceUsd && p.priceUsd > 0);

  const savePicked = (d: DiscountItem) =>
    run(
      () =>
        fetch("/api/admin/discounts/assign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ discountId: d.id, productIds: Array.from(picked) }),
        }),
      `Listo: «${d.name}» se aplica a ${picked.size} ${picked.size === 1 ? "producto" : "productos"}.`
    );

  return (
    <div className="space-y-5">
      {error && (
        <div role="alert" className="rounded-lg border border-wine/50 bg-wine/10 px-4 py-3 font-ui text-sm text-wine-bright">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg border border-green-800/50 bg-green-900/20 px-4 py-3 font-ui text-sm text-green-300">
          {notice}
        </div>
      )}

      {form ? (
        <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-gold/25 bg-noir-surface/40 p-5">
          <p className="font-display text-lg text-gold-pale">{form.id ? "Editar descuento" : "Nuevo descuento"}</p>
          <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
            <div>
              <label className={labelClass} htmlFor="d-name">Nombre</label>
              <input id="d-name" required maxLength={60} className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Black Friday" />
              <p className={hintClass}>Es lo que ve la persona en la etiqueta del producto.</p>
            </div>
            <div>
              <label className={labelClass} htmlFor="d-pct">Porcentaje</label>
              <input id="d-pct" required inputMode="numeric" className={inputClass} value={form.percent} onChange={(e) => setForm({ ...form, percent: e.target.value })} placeholder="30" />
              <p className={hintClass}>Entre 1 y 90.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="d-start">Empieza (opcional)</label>
              <input id="d-start" type="datetime-local" className={inputClass} value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="d-end">Termina (opcional)</label>
              <input id="d-end" type="datetime-local" className={inputClass} value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
            </div>
          </div>
          <p className={hintClass}>
            Con fecha de fin, el descuento se apaga solo y los productos vuelven a su precio de lista. Sin fechas, queda activo hasta
            que lo apagues. Las horas son las de tu computadora.
          </p>
          <label className="flex items-center gap-2 font-ui text-sm text-gold-pale">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
            Descuento encendido
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg hover:bg-gold-bright disabled:opacity-60">
              {busy ? "Guardando…" : "Guardar descuento"}
            </button>
            <button type="button" onClick={() => setForm(null)} className={smallBtn}>Cancelar</button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setNotice("");
            setError("");
            setForm({ ...EMPTY_FORM });
          }}
          className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg hover:bg-gold-bright"
        >
          + Nuevo descuento
        </button>
      )}

      {discounts.length === 0 ? (
        <p className="rounded-xl border border-gold/15 p-5 font-ui text-sm text-gold-dim">
          Todavía no creaste ningún descuento. Crea el primero (por ejemplo «Black Friday», 30 %) y luego elige los productos que lo llevan.
        </p>
      ) : (
        <ul className="space-y-4">
          {discounts.map((d) => {
            const st = STATUS_LABEL[d.status];
            const isOpen = openId === d.id;
            return (
              <li key={d.id} className="rounded-xl border border-gold/20 bg-noir-surface/40 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 font-ui text-xs uppercase tracking-wide ${st.cls}`}>{st.text}</span>
                      <span className="font-ui text-xs text-gold-dim">
                        {d.productCount} {d.productCount === 1 ? "producto" : "productos"}
                      </span>
                    </div>
                    <h3 className="font-display text-xl text-gold-pale">
                      {d.name} · <span className="text-gold">{d.percent}%</span>
                    </h3>
                    <p className="mt-1 font-ui text-xs text-gold-dim">
                      {d.startsAt ? `Desde el ${formatAdminDate(d.startsAt)}` : "Sin fecha de inicio"} ·{" "}
                      {d.endsAt ? `Hasta el ${formatAdminDate(d.endsAt)}` : "Sin fecha de fin"} (hora de Argentina)
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={smallBtn} onClick={() => openPicker(d)}>
                      {isOpen ? "Cerrar productos" : "Elegir productos"}
                    </button>
                    <button type="button" className={smallBtn} disabled={busy} onClick={() => toggleActive(d)}>
                      {d.active ? "Apagar" : "Encender"}
                    </button>
                    <button
                      type="button"
                      className={smallBtn}
                      onClick={() => {
                        setNotice("");
                        setError("");
                        setForm({
                          id: d.id,
                          name: d.name,
                          percent: String(d.percent),
                          active: d.active,
                          startsAt: isoToLocalInput(d.startsAt),
                          endsAt: isoToLocalInput(d.endsAt),
                        });
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Editar
                    </button>
                    <button type="button" className={`${smallBtn} !border-wine/50 !text-wine-bright`} disabled={busy} onClick={() => remove(d)}>
                      Borrar
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-5 border-t border-gold/15 pt-4">
                    <p className="font-ui text-sm text-gold-pale">
                      Marca los productos que llevan <b>{d.name}</b>. Un producto solo puede tener un descuento: si ya tenía otro, lo reemplaza.
                      En una colección, el descuento se aplica a todos sus diseños (salvo los que tengan uno propio).
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className={smallBtn} onClick={() => setPicked(new Set(products.filter((p) => !p.parentId && sellable(p) && p.published).map((p) => p.id)))}>
                        Marcar todos los publicados
                      </button>
                      <button type="button" className={smallBtn} onClick={() => setPicked(new Set())}>Desmarcar todos</button>
                    </div>
                    <ul className="mt-3 max-h-96 space-y-1 overflow-y-auto rounded-lg border border-gold/15 p-2">
                      {ordered.map(({ item, indent }) => {
                        const other = item.discountId && item.discountId !== d.id ? nameById.get(item.discountId) : null;
                        const disabled = !sellable(item);
                        return (
                          <li key={item.id} className={indent ? "ml-6" : ""}>
                            <label className={`flex items-start gap-3 rounded-lg px-2 py-1.5 font-ui text-sm ${disabled ? "opacity-50" : "cursor-pointer hover:bg-gold/5"}`}>
                              <input
                                type="checkbox"
                                className="mt-1"
                                disabled={disabled}
                                checked={picked.has(item.id)}
                                onChange={() => togglePick(item.id)}
                              />
                              <span className="text-gold-pale">
                                {indent ? item.variantLabel || item.title : item.title}
                                <span className="ml-2 text-xs text-gold-dim">
                                  {item.isCollection ? "Colección" : item.priceUsd ? `USD ${item.priceUsd}` : "sin precio en USD"}
                                  {!item.published ? " · borrador" : ""}
                                  {other ? ` · hoy tiene «${other}»` : ""}
                                </span>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <button type="button" disabled={busy} onClick={() => savePicked(d)} className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg hover:bg-gold-bright disabled:opacity-60">
                        {busy ? "Guardando…" : `Aplicar a ${picked.size} ${picked.size === 1 ? "producto" : "productos"}`}
                      </button>
                      <span className="font-ui text-xs text-gold-dim">Solo afecta al PDF de la tienda; los precios de Amazon no cambian.</span>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
