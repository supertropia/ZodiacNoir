"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DaySummary, NamedCount } from "@/lib/daily-summary";

type Payload = {
  unseen: DaySummary[];
  hasAny: boolean;
  lastDay: string;
  pendingReadings: number;
  recent: DaySummary[];
};

const SESSION_KEY = "zn-resumen-ok";

function mergeNamed(lists: NamedCount[][], limit: number): NamedCount[] {
  const map = new Map<string, number>();
  for (const list of lists) for (const item of list) map.set(item.label, (map.get(item.label) ?? 0) + item.count);
  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

const sum = (days: DaySummary[], pick: (d: DaySummary) => number) => days.reduce((total, d) => total + pick(d), 0);

function dayLabel(day: string): string {
  return new Date(`${day}T12:00:00-03:00`).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "America/Argentina/Buenos_Aires" });
}

function rangeLabel(days: DaySummary[]): string {
  if (days.length === 0) return "";
  const first = dayLabel(days[0].day);
  const last = dayLabel(days[days.length - 1].day);
  return first === last ? first : `${first} al ${last}`;
}

function usd(value: number): string {
  return `USD ${value.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
}

function Row({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 rounded-xl border border-gold/20 bg-noir-bg/40 p-4">
      <span aria-hidden="true" className="text-2xl leading-none">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg text-gold-pale">{title}</p>
        <div className="mt-1 font-ui text-sm leading-relaxed text-gold-pale/85">{children}</div>
      </div>
    </li>
  );
}

function Detail({ items }: { items: NamedCount[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="mt-1 space-y-0.5 text-gold-pale/75">
      {items.map((item) => (
        <li key={item.label}>
          {item.label} <span className="text-gold">· {item.count}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Ventanita de novedades del panel. Lee el resumen que la tarea diaria dejó guardado (no hace cuentas pesadas).
 * Se abre sola, una vez por sesión, si hay algo que no viste; «Entendido» lo marca como visto.
 * El botón fijo «Novedades» permite volver a abrirla (muestra los últimos días si ya viste todo).
 */
export function DailySummaryModal() {
  const [data, setData] = useState<Payload | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async (): Promise<Payload | null> => {
    try {
      const res = await fetch("/api/admin/resumen-diario", { cache: "no-store" });
      if (!res.ok) return null;
      return (await res.json()) as Payload;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let alreadyChecked = false;
    try {
      alreadyChecked = sessionStorage.getItem(SESSION_KEY) === "1";
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // sin almacenamiento: se consulta igual
    }
    void load().then((payload) => {
      if (!payload) return;
      setData(payload);
      if (!alreadyChecked && payload.unseen.length > 0) setOpen(true);
    });
  }, [load]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function markSeen() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/resumen-diario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seen" }),
      });
      if (!res.ok) throw new Error();
      setData((prev) => (prev ? { ...prev, unseen: [] } : prev));
      setOpen(false);
    } catch {
      setError("No se pudo guardar. Prueba de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshNow() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/resumen-diario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refresh" }),
      });
      if (!res.ok) throw new Error();
      setData((await res.json()) as Payload);
    } catch {
      setError("No se pudo calcular ahora. Prueba de nuevo en un momento.");
    } finally {
      setBusy(false);
    }
  }

  const unseenCount = data?.unseen.length ?? 0;
  const showingNew = unseenCount > 0;
  const days = data ? (showingNew ? data.unseen : data.recent) : [];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="focus-ring fixed bottom-6 left-6 z-50 flex items-center gap-2 rounded-full border-2 border-gold bg-noir-surface px-5 py-3 font-ui text-sm font-semibold uppercase tracking-wide text-gold-pale shadow-lg transition hover:border-gold-bright"
      >
        <span aria-hidden="true">🔔</span> Novedades
        {showingNew && (
          <span className="rounded-full bg-gold px-2 py-0.5 text-xs text-noir-bg" aria-label={`${unseenCount} días sin ver`}>
            {unseenCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="novedades-titulo"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-gold/60 bg-noir-surface p-6 shadow-2xl"
          >
            <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">
              {showingNew ? "Desde tu última visita" : "Últimos días"}
              {days.length > 0 && ` · ${rangeLabel(days)}`}
            </p>
            <h2 id="novedades-titulo" className="mt-1 font-display text-3xl text-gold-pale">
              Novedades de la web
            </h2>

            {!data || !data.hasAny ? (
              <p className="mt-4 font-ui text-sm leading-relaxed text-gold-pale/85">
                Todavía no hay un resumen guardado. Se genera solo cada día a las 0:00. Si quieres verlo ahora, toca «Calcular ahora».
              </p>
            ) : (
              <Content days={days} pendingReadings={data.pendingReadings} showingNew={showingNew} />
            )}

            {error && <p className="mt-4 font-ui text-sm text-red-300">{error}</p>}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={refreshNow}
                  disabled={busy}
                  className="focus-ring rounded-full border border-gold/40 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold-pale/80 transition hover:border-gold disabled:opacity-60"
                >
                  {busy ? "Calculando…" : "Calcular ahora"}
                </button>
                <a
                  href="/admin/historial"
                  className="focus-ring rounded-full border border-gold bg-gold/10 px-4 py-2 font-ui text-xs font-semibold uppercase tracking-wide text-gold-pale transition hover:bg-gold/20"
                >
                  Ver historial
                </a>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  ref={closeRef}
                  onClick={() => setOpen(false)}
                  className="focus-ring rounded-full border border-gold/40 px-5 py-2 font-ui text-sm text-gold-pale transition hover:border-gold"
                >
                  Cerrar
                </button>
                {showingNew && (
                  <button
                    type="button"
                    onClick={markSeen}
                    disabled={busy}
                    className="focus-ring rounded-full border-2 border-gold-bright bg-gold px-5 py-2 font-ui text-sm font-semibold text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
                  >
                    Entendido
                  </button>
                )}
              </div>
            </div>
            <p className="mt-3 font-ui text-xs text-gold-dim">
              El resumen se calcula una vez al día, a las 0:00 (hora de Argentina). Lo de hoy aparece mañana.
            </p>
          </div>
        </div>
      )}
    </>
  );
}

function Content({ days, pendingReadings, showingNew }: { days: DaySummary[]; pendingReadings: number; showingNew: boolean }) {
  const cartOrders = sum(days, (d) => d.sales.cartOrders);
  const singlePurchases = sum(days, (d) => d.sales.singlePurchases);
  const readings = sum(days, (d) => d.sales.readings);
  const memberships = sum(days, (d) => d.sales.memberships);
  const salesCount = cartOrders + singlePurchases + readings + memberships;
  const salesUsd = sum(days, (d) => d.sales.totalUsd);

  const samples = sum(days, (d) => d.samples.count);
  const gifts = sum(days, (d) => d.gifts.count);
  const newSubs = sum(days, (d) => d.newsletter.newSubscribers);
  const unsubs = sum(days, (d) => d.newsletter.unsubscribes);
  const newUsers = sum(days, (d) => d.newUsers);
  const articleComments = sum(days, (d) => d.comments.onArticles);
  const communityItems = sum(days, (d) => d.comments.community);
  const visits = sum(days, (d) => d.visits.total);
  const storeViews = sum(days, (d) => d.store.storeViews);
  const buyClicks = sum(days, (d) => d.buyClicks.total);

  const nothing =
    salesCount + samples + gifts + newSubs + unsubs + newUsers + articleComments + communityItems + visits + storeViews + buyClicks === 0;

  return (
    <div className="mt-4">
      {pendingReadings > 0 && (
        <a
          href="/admin/lecturas"
          className="focus-ring mb-4 block rounded-xl border-2 border-gold-bright bg-gold/15 p-4 font-ui text-sm text-gold-pale"
        >
          ✨ Tienes <strong>{pendingReadings}</strong> {pendingReadings === 1 ? "lectura pagada" : "lecturas pagadas"} por entregar. Toca para verlas.
        </a>
      )}

      {nothing ? (
        <p className="font-ui text-sm leading-relaxed text-gold-pale/85">
          {showingNew ? "En estos días no hubo movimiento para contar." : "No hubo movimiento en los últimos días."}
        </p>
      ) : (
        <ul className="space-y-3">
          {salesCount > 0 && (
            <Row icon="💰" title={`${salesCount} ${salesCount === 1 ? "venta" : "ventas"} · ${usd(salesUsd)}`}>
              <p>
                {[
                  cartOrders > 0 && `${cartOrders} del carrito`,
                  singlePurchases > 0 && `${singlePurchases} de compra directa`,
                  readings > 0 && `${readings} ${readings === 1 ? "lectura" : "lecturas"}`,
                  memberships > 0 && `${memberships} ${memberships === 1 ? "membresía" : "membresías"}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <Detail items={mergeNamed(days.map((d) => d.sales.items.map((label) => ({ label, count: 1 }))), 6)} />
            </Row>
          )}

          {samples > 0 && (
            <Row icon="🎁" title={`${samples} ${samples === 1 ? "muestra gratis descargada" : "muestras gratis pedidas"}`}>
              <Detail items={mergeNamed(days.map((d) => d.samples.byProduct), 5)} />
            </Row>
          )}

          {gifts > 0 && (
            <Row icon="📘" title={`${gifts} ${gifts === 1 ? "regalo gratis pedido" : "regalos gratis pedidos"}`}>
              <Detail items={mergeNamed(days.map((d) => d.gifts.byGift), 5)} />
            </Row>
          )}

          {(newSubs > 0 || unsubs > 0) && (
            <Row icon="✉️" title="Newsletter">
              <p>
                {newSubs} {newSubs === 1 ? "suscriptor nuevo" : "suscriptores nuevos"} · {unsubs} {unsubs === 1 ? "baja" : "bajas"}
              </p>
            </Row>
          )}

          {newUsers > 0 && (
            <Row icon="👤" title={`${newUsers} ${newUsers === 1 ? "usuario nuevo" : "usuarios nuevos"}`}>
              <p>Personas que crearon su cuenta en la web.</p>
            </Row>
          )}

          {articleComments + communityItems > 0 && (
            <Row icon="💬" title={`${articleComments + communityItems} ${articleComments + communityItems === 1 ? "comentario o publicación" : "comentarios y publicaciones"}`}>
              <p>
                {[
                  articleComments > 0 && `${articleComments} en artículos`,
                  communityItems > 0 && `${communityItems} en la comunidad`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <Detail items={mergeNamed(days.map((d) => d.comments.byArticle), 3)} />
            </Row>
          )}

          {visits > 0 && (
            <Row icon="👀" title={`${visits.toLocaleString("es-AR")} ${visits === 1 ? "visita" : "visitas"} a páginas`}>
              <p className="text-gold-pale/70">Páginas más vistas:</p>
              <Detail items={mergeNamed(days.map((d) => d.visits.topPages), 5)} />
            </Row>
          )}

          {(storeViews > 0 || buyClicks > 0) && (
            <Row icon="🛍️" title="Tienda">
              <p>
                {storeViews} {storeViews === 1 ? "visita" : "visitas"} a la tienda · {buyClicks} {buyClicks === 1 ? "clic" : "clics"} en botones de compra
              </p>
              <Detail items={mergeNamed(days.map((d) => d.store.topProducts), 4)} />
              {buyClicks > 0 && <Detail items={mergeNamed(days.map((d) => d.buyClicks.byMethod), 3)} />}
            </Row>
          )}
        </ul>
      )}
    </div>
  );
}
