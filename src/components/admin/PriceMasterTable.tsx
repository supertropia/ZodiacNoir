"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TrackedLinkMenu } from "@/components/admin/TrackedLinkMenu";
import { parsePriceInput, priceCells, type PriceRow } from "@/lib/price-master";

type SaveResult = { key: string; ok: boolean; priceUsd?: number; error?: string };

const usd = (n: number) =>
  `USD ${n.toLocaleString("es-AR", {
    minimumFractionDigits: Math.abs(n - Math.round(n)) > 0.001 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;

/** Cómo se escribe el precio dentro de la casilla (con punto, sin separador de miles). */
const asInput = (n: number | null) => (n === null ? "" : String(Math.round(n * 100) / 100));

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function PriceMasterTable({
  rows,
  giftPct: initialGiftPct,
  activeEventName,
}: {
  rows: PriceRow[];
  giftPct: number;
  activeEventName: string | null;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const [giftPct, setGiftPct] = useState(initialGiftPct);
  const [giftDraft, setGiftDraft] = useState(String(initialGiftPct));
  const [giftBusy, setGiftBusy] = useState(false);
  const [giftNote, setGiftNote] = useState("");

  // Precio guardado de una fila (si se guardó recién, el nuevo; si no, el que vino del servidor).
  const currentOf = (row: PriceRow): number | null => (saved[row.key] !== undefined ? saved[row.key] : row.priceUsd);

  /** El precio nuevo escrito en la casilla, solo si es válido y distinto del guardado. */
  const newPriceOf = (row: PriceRow): number | null => {
    const draft = drafts[row.key];
    if (draft === undefined) return null;
    const parsed = parsePriceInput(draft);
    const current = currentOf(row);
    if (parsed === null || current === null || Math.abs(parsed - current) < 0.001) return null;
    return parsed;
  };

  const pending = useMemo(
    () =>
      rows
        .filter((row) => row.editable && checked[row.key])
        .map((row) => ({ row, from: currentOf(row), to: newPriceOf(row) }))
        .filter((item): item is { row: PriceRow; from: number | null; to: number } => item.to !== null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, checked, drafts, saved]
  );

  const invalidChecked = rows.filter((row) => {
    if (!row.editable || !checked[row.key]) return false;
    const draft = drafts[row.key];
    return draft !== undefined && parsePriceInput(draft) === null;
  });

  const visibleRows = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return rows;
    return rows.filter((row) => norm(`${row.title} ${row.section} ${row.group ?? ""}`).includes(q));
  }, [rows, query]);

  const sections = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      if (row.isCollection) continue;
      counts.set(row.section, (counts.get(row.section) ?? 0) + 1);
    }
    return Array.from(counts, ([name, count]) => ({ name, count }));
  }, [rows]);

  const onType = (row: PriceRow, value: string) => {
    setDrafts((d) => ({ ...d, [row.key]: value }));
    setErrors((e) => {
      if (!e[row.key]) return e;
      const next = { ...e };
      delete next[row.key];
      return next;
    });
    setMessage(null);
    setConfirming(false);
    // Al escribir un precio distinto, la casilla «Actualizar» se marca sola (puedes desmarcarla).
    const parsed = parsePriceInput(value);
    const current = currentOf(row);
    const changed = parsed !== null && current !== null && Math.abs(parsed - current) >= 0.001;
    setChecked((c) => ({ ...c, [row.key]: changed }));
  };

  const onCheck = (row: PriceRow, value: boolean) => {
    setChecked((c) => ({ ...c, [row.key]: value }));
    setConfirming(false);
  };

  const discardAll = () => {
    setDrafts({});
    setChecked({});
    setErrors({});
    setConfirming(false);
    setMessage(null);
  };

  const save = async () => {
    if (pending.length === 0 || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/precios", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates: pending.map(({ row, to }) => ({ kind: row.kind, id: row.id, priceUsd: to })) }),
      });
      const data = (await res.json().catch(() => null)) as { results?: SaveResult[]; error?: string } | null;
      if (!res.ok || !data?.results) {
        setMessage({ ok: false, text: data?.error || "No se pudo guardar. No se cambió ningún precio; intenta de nuevo." });
        return;
      }
      const okResults = data.results.filter((r) => r.ok && typeof r.priceUsd === "number");
      const failed = data.results.filter((r) => !r.ok);

      setSaved((s) => {
        const next = { ...s };
        for (const r of okResults) next[r.key] = r.priceUsd as number;
        return next;
      });
      setDrafts((d) => {
        const next = { ...d };
        for (const r of okResults) delete next[r.key];
        return next;
      });
      setChecked((c) => {
        const next = { ...c };
        for (const r of okResults) delete next[r.key];
        return next;
      });
      setErrors(Object.fromEntries(failed.map((r) => [r.key, r.error || "No se pudo guardar."])));
      setConfirming(false);
      setMessage(
        failed.length === 0
          ? { ok: true, text: `Listo: se actualizaron ${okResults.length} ${okResults.length === 1 ? "precio" : "precios"}. Ya se ven así en la web.` }
          : { ok: false, text: `Se actualizaron ${okResults.length} y ${failed.length} no se pudieron guardar (mira el aviso rojo en cada fila).` }
      );
      router.refresh();
    } catch {
      setMessage({ ok: false, text: "No hubo conexión. No se cambió ningún precio; intenta de nuevo." });
    } finally {
      setSaving(false);
    }
  };

  const saveGift = async () => {
    const n = Number(giftDraft.trim().replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 90) {
      setGiftNote("Escribe un número entre 0 y 90.");
      return;
    }
    setGiftBusy(true);
    setGiftNote("");
    try {
      const res = await fetch("/api/admin/precios", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ giftPct: Math.round(n) }),
      });
      const data = (await res.json().catch(() => null)) as { giftPct?: number; error?: string } | null;
      if (!res.ok || typeof data?.giftPct !== "number") {
        setGiftNote(data?.error || "No se pudo guardar.");
        return;
      }
      setGiftPct(data.giftPct);
      setGiftDraft(String(data.giftPct));
      setGiftNote("Guardado.");
    } catch {
      setGiftNote("No hubo conexión.");
    } finally {
      setGiftBusy(false);
    }
  };

  const th = "px-3 py-3 text-left font-ui text-[11px] font-medium uppercase tracking-wide text-gold-dim";
  const goTo = (name: string) => document.getElementById(`precios-${norm(name).replace(/[^a-z0-9]+/g, "-")}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  let lastSection = "";
  let lastGroup: string | null = null;

  return (
    <div>
      {/* Aviso del evento activo y regla de qué precio se cobra */}
      <div className="mb-5 rounded-xl border border-gold/15 bg-noir-surface/40 p-4 font-ui text-sm text-gold-pale/90">
        <p>
          <strong className="text-gold">Cómo leer la tabla.</strong> «Precio actual» es el precio de lista que está guardado.
          «Con descuento» es el descuento propio que tiene ese producto (o su colección) hoy. «Con promo» es el descuento del
          evento encendido en el Calendario de campañas, según la categoría. «Con gift card» es el precio con el porcentaje de
          gift card que eliges abajo.
        </p>
        <p className="mt-2 text-gold-dim">
          Regla: si un producto tiene descuento propio y además hay promo, se cobra el descuento propio (no se suman).{" "}
          {activeEventName ? (
            <>
              Promo encendida hoy: <span className="text-gold">{activeEventName}</span>.
            </>
          ) : (
            "Hoy no hay ninguna promo del calendario encendida."
          )}{" "}
          Las campañas y promos valen solo para los PDF descargables; las lecturas y membresías no las llevan.
        </p>
      </div>

      {/* Barra de herramientas */}
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="min-w-[14rem] flex-1">
          <label htmlFor="precios-buscar" className="block font-ui text-xs uppercase tracking-wide text-gold-dim">
            Buscar producto
          </label>
          <input
            id="precios-buscar"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Escribe parte del nombre…"
            className="mt-1 w-full rounded-lg border border-gold/30 bg-noir-surface px-3 py-2 font-ui text-base text-gold-pale placeholder:text-gold-dim/70 sm:text-sm"
          />
        </div>
        <div>
          <label htmlFor="precios-gift" className="block font-ui text-xs uppercase tracking-wide text-gold-dim">
            Descuento de gift card (%)
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              id="precios-gift"
              inputMode="numeric"
              value={giftDraft}
              onChange={(e) => {
                setGiftDraft(e.target.value);
                setGiftNote("");
              }}
              className="w-20 rounded-lg border border-gold/30 bg-noir-surface px-3 py-2 text-right font-ui text-base text-gold-pale sm:text-sm"
            />
            <button
              type="button"
              onClick={saveGift}
              disabled={giftBusy || giftDraft.trim() === String(giftPct)}
              className="focus-ring rounded-full border border-gold/40 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10 disabled:opacity-50"
            >
              {giftBusy ? "Guardando…" : "Guardar"}
            </button>
          </div>
          {giftNote && <p className="mt-1 font-ui text-xs text-gold-dim">{giftNote}</p>}
        </div>
        <a
          href="/api/admin/precios/exportar"
          className="focus-ring rounded-full bg-gold px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright"
        >
          Descargar Excel
        </a>
      </div>

      {/* Saltos rápidos entre bloques */}
      <div className="mb-4 flex flex-wrap gap-2" aria-label="Ir a un bloque">
        {sections.map((s) => (
          <button
            key={s.name}
            type="button"
            onClick={() => goTo(s.name)}
            className="focus-ring rounded-full border border-gold/30 px-4 py-1.5 font-ui text-xs uppercase tracking-wide text-gold-pale transition hover:border-gold hover:bg-gold/10"
          >
            {s.name} · {s.count}
          </button>
        ))}
      </div>

      {message && (
        <p
          role="status"
          className={`mb-4 rounded-lg border px-4 py-3 font-ui text-sm ${message.ok ? "border-green-700/50 bg-green-900/20 text-green-300" : "border-red-700/50 bg-red-900/20 text-red-300"}`}
        >
          {message.text}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-gold/15">
        <table className="w-full min-w-[60rem] border-collapse">
          <thead className="bg-noir-surface/80">
            <tr>
              <th className={th}>Actualizar precio</th>
              <th className={th}>Producto</th>
              <th className={th}>Precio actual</th>
              <th className={th}>Con descuento</th>
              <th className={th}>Con promo</th>
              <th className={th}>Con gift card ({giftPct} %)</th>
              <th className={th}>Compartir</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center font-body text-lg text-gold-dim">
                  No hay nada que coincida con la búsqueda.
                </td>
              </tr>
            )}
            {visibleRows.map((row) => {
              const sectionHeader = row.section !== lastSection;
              const groupHeader = row.group !== null && (sectionHeader || row.group !== lastGroup);
              lastSection = row.section;
              lastGroup = row.group;

              const current = currentOf(row);
              const next = newPriceOf(row);
              const shown = next ?? current;
              const cells = priceCells(row, shown, giftPct);
              const isChecked = Boolean(checked[row.key]);
              const rowError = errors[row.key];
              const draftInvalid = row.editable && drafts[row.key] !== undefined && parsePriceInput(drafts[row.key]) === null;
              const ownWins = row.discountPct > 0 && row.promoPct > 0;
              const jump = norm(row.section).replace(/[^a-z0-9]+/g, "-");

              return (
                <Fragment key={row.key}>
                  {sectionHeader && (
                    <tr id={`precios-${jump}`} className="scroll-mt-24 bg-gold/10">
                      <td colSpan={7} className="px-4 py-2.5 font-display text-lg text-gold-pale">
                        {row.section}
                      </td>
                    </tr>
                  )}
                  {groupHeader && (
                    <tr className="bg-noir-surface/60">
                      <td colSpan={7} className="px-4 py-1.5 font-ui text-xs font-medium uppercase tracking-wide text-gold">
                        {row.group}
                      </td>
                    </tr>
                  )}
                  <tr className={`border-t border-gold/10 align-top ${isChecked && next !== null ? "bg-gold/5" : ""}`}>
                    <td className="px-3 py-3">
                      {row.editable ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => onCheck(row, e.target.checked)}
                            aria-label={`Actualizar el precio de ${row.title}`}
                            className="h-5 w-5 shrink-0 accent-gold"
                          />
                          <span className="font-ui text-xs text-gold-dim">USD</span>
                          <input
                            inputMode="decimal"
                            value={drafts[row.key] ?? asInput(current)}
                            onChange={(e) => onType(row, e.target.value)}
                            aria-label={`Precio nuevo de ${row.title}`}
                            className={`w-24 rounded-lg border bg-noir-surface px-2 py-1.5 text-right font-ui text-base text-gold-pale sm:text-sm ${draftInvalid ? "border-red-500" : "border-gold/30"}`}
                          />
                        </div>
                      ) : (
                        <span className="font-ui text-xs text-gold-dim">—</span>
                      )}
                      {draftInvalid && <p className="mt-1 font-ui text-[11px] text-red-300">Escribe un precio mayor a 0.</p>}
                      {rowError && <p className="mt-1 max-w-[14rem] font-ui text-[11px] text-red-300">{rowError}</p>}
                    </td>
                    <td className={`px-3 py-3 ${row.isDesign ? "pl-6" : ""}`}>
                      <p className="font-body text-base text-gold-pale">
                        {row.isDesign && <span className="mr-1 text-gold-dim">↳</span>}
                        {row.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 font-ui text-[11px] text-gold-dim">
                        {row.kind === "product" && !row.published && <span className="rounded-full bg-gold/15 px-2 py-0.5 uppercase">Borrador</span>}
                        {row.kind === "reading" && !row.published && <span className="rounded-full bg-gold/15 px-2 py-0.5 uppercase">Oculta</span>}
                        {row.isCollection && <span className="rounded-full border border-gold/40 px-2 py-0.5 uppercase">Colección</span>}
                        {row.kind === "plan" && row.interval && <span>por {row.interval}</span>}
                        {(row.amazonKindle || row.amazonPaperback) && (
                          <span>
                            Amazon:{" "}
                            {[row.amazonKindle && `Kindle ${row.amazonKindle}`, row.amazonPaperback && `papel ${row.amazonPaperback}`]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                        {row.note && <span>{row.note}</span>}
                      </p>
                    </td>
                    <td className="px-3 py-3 font-ui text-sm text-gold-pale">
                      {current !== null ? usd(current) : <span className="text-gold-dim">—</span>}
                      {next !== null && (
                        <p className="mt-0.5 text-[11px] text-gold">
                          pasará a {usd(next)}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 font-ui text-sm">
                      {!row.campaignEligible ? (
                        <span className="text-gold-dim">{row.kind === "product" && !row.isCollection ? "—" : row.kind === "product" ? "" : "No aplica"}</span>
                      ) : cells.withDiscount !== null ? (
                        <>
                          <span className="text-gold-pale">{usd(cells.withDiscount)}</span>
                          <p className="text-[11px] text-gold-dim">
                            −{row.discountPct} %{row.discountName ? ` · ${row.discountName}` : ""}
                          </p>
                        </>
                      ) : (
                        <span className="text-gold-dim">Sin descuento</span>
                      )}
                    </td>
                    <td className="px-3 py-3 font-ui text-sm">
                      {!row.campaignEligible ? (
                        <span className="text-gold-dim">{row.kind === "product" && !row.isCollection ? "—" : row.kind === "product" ? "" : "No aplica"}</span>
                      ) : cells.withPromo !== null ? (
                        <div className={ownWins ? "opacity-60" : ""}>
                          <span className="text-gold-pale">{usd(cells.withPromo)}</span>
                          <p className="text-[11px] text-gold-dim">
                            −{row.promoPct} %{row.promoName ? ` · ${row.promoName}` : ""}
                          </p>
                          {ownWins && <p className="text-[11px] text-gold">No se usa: manda el descuento propio.</p>}
                        </div>
                      ) : (
                        <span className="text-gold-dim">Sin promo</span>
                      )}
                    </td>
                    <td className="px-3 py-3 font-ui text-sm">
                      {!row.giftEligible ? (
                        <span className="text-gold-dim">{row.isCollection ? "" : "No aplica"}</span>
                      ) : cells.withGift !== null ? (
                        <span className="text-gold-pale">{usd(cells.withGift)}</span>
                      ) : (
                        <span className="text-gold-dim">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <TrackedLinkMenu path={row.path} label="Compartir link" />
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 font-ui text-xs text-gold-dim">
        Las gift cards todavía no se venden en la web: esa columna muestra cuánto costaría cada cosa con el porcentaje que pongas
        arriba. Los precios de Amazon se muestran solo como referencia; se cambian desde Editar en cada producto.
      </p>

      {/* Barra de guardado: solo aparece si hay algo marcado */}
      {(pending.length > 0 || invalidChecked.length > 0) && (
        <div className="sticky bottom-3 z-20 mt-6 rounded-xl border border-gold/40 bg-noir-bg p-4 shadow-xl">
          {invalidChecked.length > 0 && (
            <p className="mb-2 font-ui text-sm text-red-300">
              Hay {invalidChecked.length} {invalidChecked.length === 1 ? "precio marcado" : "precios marcados"} con un valor que no sirve: corrígelo para poder guardar.
            </p>
          )}
          {!confirming ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-ui text-sm text-gold-pale">
                {pending.length} {pending.length === 1 ? "precio marcado" : "precios marcados"} para actualizar.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={discardAll}
                  className="focus-ring rounded-full border border-gold/40 px-5 py-2 font-ui text-xs uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10"
                >
                  Descartar cambios
                </button>
                <button
                  type="button"
                  disabled={pending.length === 0 || invalidChecked.length > 0}
                  onClick={() => setConfirming(true)}
                  className="focus-ring rounded-full bg-gold px-5 py-2 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-50"
                >
                  Revisar y guardar
                </button>
              </div>
            </div>
          ) : (
            <div>
              <p className="font-ui text-sm font-medium text-gold-pale">Se van a cambiar estos precios en la web (todos en dólares):</p>
              <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto font-ui text-sm text-gold-pale/90">
                {pending.map(({ row, from, to }) => (
                  <li key={row.key}>
                    {row.title}: {from !== null ? usd(from) : "—"} → <span className="text-gold">{usd(to)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="focus-ring rounded-full bg-gold px-5 py-2 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
                >
                  {saving ? "Guardando…" : "Confirmar y guardar"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={saving}
                  className="focus-ring rounded-full border border-gold/40 px-5 py-2 font-ui text-xs uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10"
                >
                  Volver
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
