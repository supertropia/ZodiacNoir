"use client";

import { useMemo, useState } from "react";

export type FollowUpRow = {
  /** Identificador único de la fila. */
  key: string;
  email: string;
  name: string;
  kind: "muestra" | "carrito" | "regalo";
  /** Producto, regalo o productos del carrito que captaron el interés. */
  interest: string;
  /** Cuándo se interesó (ISO). */
  when: string;
  /** Desde dónde se interesó, escrito en español (por ejemplo «Muestra gratis»). */
  from: string;
  /** De dónde llegó a la web (YouTube, Instagram, Directo…). */
  origin: string;
  /** Estado del seguimiento, ya escrito en español. */
  followUp: string;
  /** Para filtrar: enviado, pendiente, no-enviado o sin (no tiene correo de seguimiento). */
  stage: "enviado" | "pendiente" | "no-enviado" | "sin";
  tone: "ok" | "wait" | "off" | "bad";
  bought: boolean;
  unsubscribed: boolean;
};

export type ReplyState = { replied: boolean; note: string };

const KIND_LABEL: Record<FollowUpRow["kind"], string> = { muestra: "Muestra gratis", carrito: "Carrito", regalo: "Regalo gratis" };
const STAGE_LABEL: Record<FollowUpRow["stage"], string> = {
  enviado: "Seguimiento enviado",
  pendiente: "Pendiente",
  "no-enviado": "No se envió",
  sin: "Sin correo de seguimiento",
};

const dateFormatter = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : dateFormatter.format(date);
}

function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

const PAGE_SIZE = 60;

/** Lista única de personas con interés en un producto: qué las atrajo, de dónde llegaron, seguimiento, respuesta y compra. */
export function FollowUpTable({ rows, initialReplies }: { rows: FollowUpRow[]; initialReplies: Record<string, ReplyState> }) {
  const [kind, setKind] = useState<"" | FollowUpRow["kind"]>("");
  const [stage, setStage] = useState<"" | FollowUpRow["stage"]>("");
  const [replyFilter, setReplyFilter] = useState<"" | "si" | "no">("");
  const [boughtFilter, setBoughtFilter] = useState<"" | "si" | "no">("");
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [replies, setReplies] = useState<Record<string, ReplyState>>(initialReplies);
  const [notes, setNotes] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(initialReplies).map(([email, r]) => [email, r.note]))
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (kind && r.kind !== kind) return false;
      if (stage && r.stage !== stage) return false;
      const replied = replies[r.email]?.replied === true;
      if (replyFilter === "si" && !replied) return false;
      if (replyFilter === "no" && replied) return false;
      if (boughtFilter === "si" && !r.bought) return false;
      if (boughtFilter === "no" && r.bought) return false;
      if (q && !r.email.toLowerCase().includes(q) && !r.interest.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, kind, stage, replyFilter, boughtFilter, query, replies]);

  async function save(email: string, replied: boolean, note: string) {
    setBusy(email);
    setError("");
    try {
      const res = await fetch("/api/admin/seguimiento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, replied, note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "No se pudo guardar.");
      setReplies((prev) => ({ ...prev, [email]: { replied, note } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setBusy(null);
    }
  }

  function downloadCsv() {
    const header = ["Nombre", "Correo", "Tipo de interés", "Producto o regalo", "Fecha", "Desde dónde se interesó", "De dónde llegó", "Seguimiento", "Respondió", "Nota", "Compró", "Newsletter"];
    const lines = [header.map(csvCell).join(";")];
    for (const r of filtered) {
      const rep = replies[r.email];
      lines.push(
        [
          r.name,
          r.email,
          KIND_LABEL[r.kind],
          r.interest,
          formatDate(r.when),
          r.from,
          r.origin,
          r.followUp,
          rep?.replied ? "Sí" : "No",
          rep?.note ?? "",
          r.bought ? "Sí" : "No",
          r.unsubscribed ? "Baja" : "Activo",
        ]
          .map(csvCell)
          .join(";")
      );
    }
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `seguimiento-de-interes-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const fieldClass = "focus-ring w-full rounded-lg border border-gold/25 bg-noir-bg px-3 py-2 font-ui text-sm text-gold-pale";
  const toneClass = (tone: FollowUpRow["tone"]) =>
    tone === "ok" ? "text-green-300" : tone === "bad" ? "text-wine-bright" : tone === "off" ? "text-gold-pale/55" : "text-gold-pale/90";

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="block font-ui text-xs text-gold-dim">
          Tipo de interés
          <select className={fieldClass} value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); setVisible(PAGE_SIZE); }}>
            <option value="">Todos</option>
            <option value="muestra">Muestra gratis</option>
            <option value="carrito">Carrito</option>
            <option value="regalo">Regalo gratis</option>
          </select>
        </label>
        <label className="block font-ui text-xs text-gold-dim">
          Seguimiento
          <select className={fieldClass} value={stage} onChange={(e) => { setStage(e.target.value as typeof stage); setVisible(PAGE_SIZE); }}>
            <option value="">Todos</option>
            <option value="enviado">Enviado</option>
            <option value="pendiente">Pendiente</option>
            <option value="no-enviado">No se envió</option>
            <option value="sin">Sin correo de seguimiento</option>
          </select>
        </label>
        <label className="block font-ui text-xs text-gold-dim">
          ¿Respondió?
          <select className={fieldClass} value={replyFilter} onChange={(e) => { setReplyFilter(e.target.value as typeof replyFilter); setVisible(PAGE_SIZE); }}>
            <option value="">Todos</option>
            <option value="si">Sí respondió</option>
            <option value="no">Todavía no</option>
          </select>
        </label>
        <label className="block font-ui text-xs text-gold-dim">
          ¿Compró?
          <select className={fieldClass} value={boughtFilter} onChange={(e) => { setBoughtFilter(e.target.value as typeof boughtFilter); setVisible(PAGE_SIZE); }}>
            <option value="">Todos</option>
            <option value="si">Sí compró</option>
            <option value="no">No compró (venta pendiente)</option>
          </select>
        </label>
        <label className="block font-ui text-xs text-gold-dim">
          Buscar
          <input className={fieldClass} value={query} onChange={(e) => { setQuery(e.target.value); setVisible(PAGE_SIZE); }} placeholder="Correo, nombre o producto" />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="font-ui text-sm text-gold-pale">{filtered.length} {filtered.length === 1 ? "registro" : "registros"}</p>
        <button
          type="button"
          onClick={downloadCsv}
          className="focus-ring rounded-full border border-gold/40 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold transition hover:border-gold hover:bg-gold/10"
        >
          Descargar lo que ves (Excel / CSV)
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 font-ui text-sm text-wine-bright">
          {error}
        </p>
      )}

      <div className="mt-4 overflow-x-auto rounded-xl border border-gold/20">
        <table className="w-full min-w-[1040px] text-left font-ui text-sm">
          <thead className="bg-noir-surface/80 text-xs uppercase tracking-wide text-gold-pale/70">
            <tr>
              <th className="px-3 py-2">Persona</th>
              <th className="px-3 py-2">Qué captó su interés</th>
              <th className="px-3 py-2">Llegó desde</th>
              <th className="px-3 py-2">Seguimiento</th>
              <th className="px-3 py-2">¿Respondió?</th>
              <th className="px-3 py-2">¿Compró?</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, visible).map((r) => {
              const rep = replies[r.email];
              const replied = rep?.replied === true;
              return (
                <tr key={r.key} className="border-t border-gold/10 align-top">
                  <td className="px-3 py-2 text-gold-pale">
                    <div className="break-all">{r.email}</div>
                    {r.name && <div className="text-xs text-gold-pale/60">{r.name}</div>}
                    {r.unsubscribed && <div className="text-xs text-wine-bright">Se dio de baja del newsletter</div>}
                  </td>
                  <td className="px-3 py-2 text-gold-pale/85">
                    <div className="text-xs uppercase tracking-wide text-gold-dim">{r.from}</div>
                    <div>{r.interest}</div>
                    <div className="text-xs text-gold-pale/55">{formatDate(r.when)}</div>
                  </td>
                  <td className="px-3 py-2 text-gold-pale/80">{r.origin}</td>
                  <td className={`px-3 py-2 ${toneClass(r.tone)}`}>
                    <div className="text-xs uppercase tracking-wide opacity-70">{STAGE_LABEL[r.stage]}</div>
                    <div>{r.followUp}</div>
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      disabled={busy === r.email}
                      onClick={() => save(r.email, !replied, notes[r.email] ?? rep?.note ?? "")}
                      aria-pressed={replied}
                      className={`focus-ring rounded-full border px-3 py-1 text-xs font-medium transition disabled:opacity-60 ${
                        replied ? "border-green-400/60 bg-green-900/40 text-green-200" : "border-gold/40 text-gold hover:bg-gold/10"
                      }`}
                    >
                      {replied ? "✓ Respondió" : "Marcar: respondió"}
                    </button>
                    <input
                      value={notes[r.email] ?? ""}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [r.email]: e.target.value }))}
                      onBlur={() => {
                        const note = (notes[r.email] ?? "").trim();
                        if (note !== (rep?.note ?? "")) save(r.email, replied, note);
                      }}
                      maxLength={300}
                      placeholder="Nota (opcional)"
                      aria-label={`Nota sobre ${r.email}`}
                      className="focus-ring mt-2 w-full rounded-lg border border-gold/20 bg-noir-bg px-2 py-1 text-xs text-gold-pale placeholder:text-gold-dim/70"
                    />
                  </td>
                  <td className={`px-3 py-2 ${r.bought ? "text-green-300" : "text-gold-pale/60"}`}>{r.bought ? "¡Sí!" : "Todavía no"}</td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-gold-pale/60">
                  No hay registros con esos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {filtered.length > visible && (
        <button
          type="button"
          onClick={() => setVisible((v) => v + PAGE_SIZE)}
          className="focus-ring mt-4 rounded-full border border-gold/40 px-5 py-2 font-ui text-sm text-gold-pale hover:bg-gold/10"
        >
          Ver más ({filtered.length - visible} restantes)
        </button>
      )}
    </div>
  );
}
