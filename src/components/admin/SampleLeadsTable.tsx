"use client";

import { useMemo, useState } from "react";

export type SampleLeadRow = {
  email: string;
  /** Nombre que escribió la persona al pedir la muestra. */
  name: string;
  productTitle: string;
  /** Fecha del pedido (ISO). */
  createdAt: string;
  requestCount: number;
  /** Fecha en que se envió la muestra (ISO) o null si el envío falló. */
  sampleSentAt: string | null;
  /** Estado del correo de seguimiento, ya escrito en español. */
  followUpLabel: string;
  /** Fecha de baja del newsletter (ISO) o null si sigue activo. */
  unsubscribedAt: string | null;
};

const PAGE_SIZE = 50;

const dateFormatter = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : dateFormatter.format(date);
}

function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Correos captados por interés de productos: quién pidió una muestra, de qué producto y si sigue suscripto. */
export function SampleLeadsTable({ rows, truncated }: { rows: SampleLeadRow[]; truncated: boolean }) {
  const [product, setProduct] = useState("");
  const [status, setStatus] = useState<"todos" | "activos" | "bajas">("todos");
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const products = useMemo(() => Array.from(new Set(rows.map((r) => r.productTitle))).sort(), [rows]);

  // Cuántos correos captó cada producto (activos y bajas).
  const perProduct = useMemo(() => {
    const map = new Map<string, { total: number; active: number }>();
    for (const r of rows) {
      const item = map.get(r.productTitle) ?? { total: 0, active: 0 };
      item.total += 1;
      if (!r.unsubscribedAt) item.active += 1;
      map.set(r.productTitle, item);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (product && r.productTitle !== product) return false;
      if (status === "activos" && r.unsubscribedAt) return false;
      if (status === "bajas" && !r.unsubscribedAt) return false;
      if (q && !r.email.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, product, status, query]);

  function downloadCsv() {
    const header = ["Nombre", "Correo", "Producto que captó el correo", "Fecha del pedido", "Pedidos", "Muestra enviada", "Seguimiento", "Newsletter", "Fecha de baja"];
    const lines = [header.map(csvCell).join(";")];
    for (const r of filtered) {
      lines.push(
        [
          r.name,
          r.email,
          r.productTitle,
          formatDate(r.createdAt),
          String(r.requestCount),
          r.sampleSentAt ? formatDate(r.sampleSentAt) : "No se envió",
          r.followUpLabel,
          r.unsubscribedAt ? "Baja" : "Activo",
          formatDate(r.unsubscribedAt),
        ]
          .map(csvCell)
          .join(";")
      );
    }
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `correos-por-interes-de-productos-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const fieldClass = "focus-ring w-full rounded-lg border border-gold/25 bg-noir-bg px-3 py-2 font-ui text-sm text-gold-pale";

  return (
    <details className="mb-10 rounded-xl border border-gold/25 bg-noir-surface/40 p-5" aria-label="Correos captados por interés de productos">
      <summary className="cursor-pointer font-display text-xl text-gold-pale">
        Correos captados por interés de productos <span className="font-ui text-sm text-gold-dim">({rows.length})</span>
      </summary>
      <p className="mt-3 font-ui text-xs leading-relaxed text-gold-dim">
        Personas que pidieron la muestra gratis de un producto. Todas quedan también en la lista de suscriptores de arriba (origen «Muestra
        gratis de un producto»); aquí ves de qué producto vino cada correo y si después se dio de baja.
      </p>

      {perProduct.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[20rem] text-left font-ui text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-gold-dim">
                <th className="py-2 pr-4 font-medium">Producto</th>
                <th className="py-2 pr-4 text-right font-medium">Correos captados</th>
                <th className="py-2 text-right font-medium">Siguen activos</th>
              </tr>
            </thead>
            <tbody>
              {perProduct.map(([title, n]) => (
                <tr key={title} className="border-t border-gold/15 text-gold-pale">
                  <td className="py-2 pr-4">{title}</td>
                  <td className="py-2 pr-4 text-right">{n.total}</td>
                  <td className="py-2 text-right">{n.active}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <label className="block font-ui text-xs text-gold-dim">
          Producto
          <select className={`${fieldClass} mt-1`} value={product} onChange={(e) => { setProduct(e.target.value); setVisible(PAGE_SIZE); }}>
            <option value="">Todos los productos</option>
            {products.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="block font-ui text-xs text-gold-dim">
          Newsletter
          <select className={`${fieldClass} mt-1`} value={status} onChange={(e) => { setStatus(e.target.value as "todos" | "activos" | "bajas"); setVisible(PAGE_SIZE); }}>
            <option value="todos">Todos</option>
            <option value="activos">Siguen suscriptos</option>
            <option value="bajas">Se dieron de baja</option>
          </select>
        </label>
        <label className="block font-ui text-xs text-gold-dim">
          Buscar por correo
          <input type="search" className={`${fieldClass} mt-1`} value={query} placeholder="Escribe parte del correo" onChange={(e) => { setQuery(e.target.value); setVisible(PAGE_SIZE); }} />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="font-ui text-sm text-gold-pale" role="status">
          {filtered.length} {filtered.length === 1 ? "pedido" : "pedidos"}
        </p>
        <button
          type="button"
          onClick={downloadCsv}
          disabled={filtered.length === 0}
          className="focus-ring rounded-full border border-gold/40 px-4 py-2 font-ui text-sm text-gold transition hover:bg-gold/10 disabled:opacity-50"
        >
          Descargar lo que ves (Excel / CSV)
        </button>
      </div>

      {truncated && <p className="mt-3 font-ui text-xs text-gold-dim">Se muestran los {rows.length} pedidos más recientes.</p>}

      {filtered.length === 0 ? (
        <p className="mt-4 font-ui text-sm text-gold-pale">Todavía no hay pedidos que coincidan.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[56rem] text-left font-ui text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-gold-dim">
                <th className="py-2 pr-4 font-medium">Nombre</th>
                <th className="py-2 pr-4 font-medium">Correo</th>
                <th className="py-2 pr-4 font-medium">Producto que lo captó</th>
                <th className="py-2 pr-4 font-medium">Pedido</th>
                <th className="py-2 pr-4 font-medium">Muestra</th>
                <th className="py-2 pr-4 font-medium">Seguimiento</th>
                <th className="py-2 font-medium">Newsletter</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, visible).map((r) => (
                <tr key={`${r.email}|${r.productTitle}`} className="border-t border-gold/15 align-top text-gold-pale">
                  <td className="py-2 pr-4">{r.name || "—"}</td>
                  <td className="break-all py-2 pr-4">{r.email}</td>
                  <td className="py-2 pr-4">{r.productTitle}</td>
                  <td className="whitespace-nowrap py-2 pr-4">
                    {formatDate(r.createdAt)}
                    {r.requestCount > 1 && <span className="block text-xs text-gold-dim">la pidió {r.requestCount} veces</span>}
                  </td>
                  <td className="py-2 pr-4">
                    {r.sampleSentAt ? "Enviada" : <span className="text-wine-bright">No se envió</span>}
                  </td>
                  <td className="py-2 pr-4">{r.followUpLabel}</td>
                  <td className="py-2">
                    {r.unsubscribedAt ? (
                      <span className="rounded-full border border-gold/30 px-2 py-0.5 text-xs text-gold-dim">Baja · {formatDate(r.unsubscribedAt)}</span>
                    ) : (
                      <span className="rounded-full border border-gold/50 bg-gold/10 px-2 py-0.5 text-xs text-gold">Activo</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > visible && (
        <button
          type="button"
          onClick={() => setVisible((v) => v + PAGE_SIZE)}
          className="focus-ring mt-4 rounded-full border border-gold/40 px-4 py-2 font-ui text-sm text-gold transition hover:bg-gold/10"
        >
          Mostrar más ({filtered.length - visible} restantes)
        </button>
      )}
    </details>
  );
}
