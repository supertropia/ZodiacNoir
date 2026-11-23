"use client";

import { useMemo, useState } from "react";

export type GiftSignupRow = {
  email: string;
  name: string;
  /** Nombre de la red ya escrito en español (Instagram, TikTok…). */
  sourceLabel: string;
  campaign: string;
  createdAt: string;
  requestCount: number;
  sentAt: string | null;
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

/** Personas que pidieron un regalo: de qué red y campaña llegaron, si recibieron el PDF y si siguen suscriptas. */
export function GiftSignupsTable({ rows, giftSlug, truncated }: { rows: GiftSignupRow[]; giftSlug: string; truncated: boolean }) {
  const [campaign, setCampaign] = useState("");
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const campaigns = useMemo(() => Array.from(new Set(rows.map((r) => r.campaign || ""))).sort(), [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (campaign !== "" && (campaign === "__none" ? r.campaign !== "" : r.campaign !== campaign)) return false;
      if (q && !r.email.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, campaign, query]);

  function downloadCsv() {
    const header = ["Nombre", "Correo", "Red", "Campaña", "Fecha del pedido", "Pedidos", "Regalo enviado", "Newsletter", "Fecha de baja"];
    const lines = [header.map(csvCell).join(";")];
    for (const r of filtered) {
      lines.push(
        [
          r.name,
          r.email,
          r.sourceLabel,
          r.campaign || "(sin campaña)",
          formatDate(r.createdAt),
          String(r.requestCount),
          r.sentAt ? formatDate(r.sentAt) : "No se envió",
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
    link.download = `regalo-${giftSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const fieldClass = "focus-ring w-full rounded-lg border border-gold/25 bg-noir-bg px-3 py-2 font-ui text-sm text-gold-pale";

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block font-ui text-xs text-gold-dim">
          Campaña
          <select className={`${fieldClass} mt-1`} value={campaign} onChange={(e) => { setCampaign(e.target.value); setVisible(PAGE_SIZE); }}>
            <option value="">Todas</option>
            {campaigns.map((c) => (
              <option key={c || "__none"} value={c || "__none"}>{c || "(sin campaña)"}</option>
            ))}
          </select>
        </label>
        <label className="block font-ui text-xs text-gold-dim">
          Buscar por nombre o correo
          <input type="search" className={`${fieldClass} mt-1`} value={query} placeholder="Escribe parte del nombre o del correo" onChange={(e) => { setQuery(e.target.value); setVisible(PAGE_SIZE); }} />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="font-ui text-sm text-gold-pale" role="status">
          {filtered.length} {filtered.length === 1 ? "persona" : "personas"}
        </p>
        <button type="button" onClick={downloadCsv} disabled={filtered.length === 0} className="focus-ring rounded-full border border-gold/40 px-4 py-2 font-ui text-sm text-gold transition hover:bg-gold/10 disabled:opacity-50">
          Descargar lo que ves (Excel / CSV)
        </button>
      </div>

      {truncated && <p className="mt-3 font-ui text-xs text-gold-dim">Se muestran los {rows.length} pedidos más recientes.</p>}

      {filtered.length === 0 ? (
        <p className="mt-4 font-ui text-sm text-gold-pale">Todavía no hay pedidos que coincidan.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[46rem] text-left font-ui text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-gold-dim">
                <th className="py-2 pr-4 font-medium">Nombre</th>
                <th className="py-2 pr-4 font-medium">Correo</th>
                <th className="py-2 pr-4 font-medium">Red</th>
                <th className="py-2 pr-4 font-medium">Campaña</th>
                <th className="py-2 pr-4 font-medium">Pedido</th>
                <th className="py-2 pr-4 font-medium">Regalo</th>
                <th className="py-2 font-medium">Newsletter</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, visible).map((r) => (
                <tr key={r.email} className="border-t border-gold/15 align-top text-gold-pale">
                  <td className="py-2 pr-4">{r.name || "—"}</td>
                  <td className="py-2 pr-4 break-all">{r.email}</td>
                  <td className="py-2 pr-4">{r.sourceLabel}</td>
                  <td className="py-2 pr-4">{r.campaign || "—"}</td>
                  <td className="py-2 pr-4">{formatDate(r.createdAt)}{r.requestCount > 1 ? ` (×${r.requestCount})` : ""}</td>
                  <td className="py-2 pr-4">{r.sentAt ? "Enviado" : "No se envió"}</td>
                  <td className="py-2">{r.unsubscribedAt ? `Baja (${formatDate(r.unsubscribedAt)})` : "Activo"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > visible && (
        <button type="button" onClick={() => setVisible((v) => v + PAGE_SIZE)} className="focus-ring mt-4 rounded-full border border-gold/40 px-4 py-2 font-ui text-sm text-gold transition hover:bg-gold/10">
          Ver más
        </button>
      )}
    </div>
  );
}
