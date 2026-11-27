"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { formatAdminDate, isoToLocalInput, localInputToIso } from "@/lib/datetime-local";
import { BANNER_TEXT_LIMITS } from "@/lib/article-code-banner-shared";

const inputClass =
  "w-full rounded-lg border border-gold/25 bg-transparent px-4 py-2.5 font-ui text-sm text-gold-pale placeholder:text-gold-dim/60 focus:border-gold focus:outline-none";
const labelClass = "mb-1.5 block font-ui text-xs uppercase tracking-wide text-gold-dim";
const hintClass = "mt-1.5 font-ui text-xs text-gold-dim";
const smallBtn =
  "focus-ring rounded-full border border-gold/40 px-4 py-1.5 font-ui text-xs uppercase tracking-wide text-gold hover:bg-gold/10 disabled:opacity-50";
const mainBtn =
  "focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg hover:bg-gold-bright disabled:opacity-50";

export type CodeItem = {
  id: string;
  code: string;
  percent: number;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  maxUses: number | null;
  usedCount: number;
  paidCount: number;
  onePerPerson: boolean;
  note: string | null;
  /** Estado calculado en el servidor. */
  status: "active" | "scheduled" | "expired" | "off" | "exhausted";
};

export type BannerSettingItem = { enabled: boolean; codeId: string; title: string; text: string };

const STATUS_LABEL: Record<CodeItem["status"], { text: string; cls: string }> = {
  active: { text: "Funcionando", cls: "bg-green-800/40 text-green-300" },
  scheduled: { text: "Programado", cls: "bg-gold/15 text-gold-pale" },
  expired: { text: "Vencido", cls: "bg-gold/10 text-gold-dim" },
  off: { text: "Apagado", cls: "bg-gold/10 text-gold-dim" },
  exhausted: { text: "Agotado", cls: "bg-wine/30 text-wine-bright" },
};

type FormState = {
  id: string | null;
  code: string;
  percent: string;
  maxUses: string;
  onePerPerson: boolean;
  active: boolean;
  startsAt: string;
  endsAt: string;
  note: string;
};
const EMPTY_FORM: FormState = {
  id: null,
  code: "",
  percent: "",
  maxUses: "",
  onePerPerson: true,
  active: true,
  startsAt: "",
  endsAt: "",
  note: "",
};

/**
 * Códigos de descuento: se crean con un porcentaje y límites (fechas, usos), el sistema genera un código corto y seguro,
 * y la persona lo escribe al pagar (tienda de PDF y lecturas). Abajo se configura el banner del final de los artículos.
 */
export function CodesManager({ codes, banner }: { codes: CodeItem[]; banner: BannerSettingItem }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bn, setBn] = useState<BannerSettingItem>(banner);

  const run = async (fn: () => Promise<Response>, okMessage: string | ((data: Record<string, unknown>) => string), after?: () => void) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fn();
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) throw new Error(typeof data?.error === "string" ? data.error : "No se pudo guardar.");
      setNotice(typeof okMessage === "function" ? okMessage(data) : okMessage);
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
      code: form.code,
      percent: form.percent,
      maxUses: form.maxUses,
      onePerPerson: form.onePerPerson,
      active: form.active,
      startsAt: localInputToIso(form.startsAt),
      endsAt: localInputToIso(form.endsAt),
      note: form.note,
    });
    run(
      () =>
        fetch(form.id ? `/api/admin/codes/${form.id}` : "/api/admin/codes", {
          method: form.id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body,
        }),
      (data) => (form.id ? "Código guardado." : `Código creado: ${String(data.code ?? "")}. Ya puedes compartirlo.`),
      () => setForm(null)
    );
  };

  const toggleActive = (c: CodeItem) =>
    run(
      () =>
        fetch(`/api/admin/codes/${c.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: !c.active }),
        }),
      c.active ? "Código apagado: ya no funciona." : "Código encendido."
    );

  const remove = (c: CodeItem) => {
    if (!window.confirm(`¿Borrar el código ${c.code}? Deja de funcionar y se pierde su historial de usos.`)) return;
    run(() => fetch(`/api/admin/codes/${c.id}`, { method: "DELETE" }), "Código borrado.");
  };

  const edit = (c: CodeItem) =>
    setForm({
      id: c.id,
      code: c.code,
      percent: String(c.percent),
      maxUses: c.maxUses === null ? "" : String(c.maxUses),
      onePerPerson: c.onePerPerson,
      active: c.active,
      startsAt: isoToLocalInput(c.startsAt),
      endsAt: isoToLocalInput(c.endsAt),
      note: c.note ?? "",
    });

  const copy = async (c: CodeItem) => {
    try {
      await navigator.clipboard.writeText(c.code);
      setCopiedId(c.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Si no se puede copiar, el código sigue a la vista.
    }
  };

  const saveBanner = (e: FormEvent) => {
    e.preventDefault();
    run(
      () =>
        fetch("/api/admin/code-banner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bn),
        }),
      bn.enabled ? "Banner guardado y visible al final de los artículos." : "Banner guardado (oculto)."
    );
  };

  const chosen = codes.find((c) => c.id === bn.codeId) ?? null;

  return (
    <div className="space-y-12">
      {(error || notice) && (
        <p
          role={error ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 font-ui text-sm ${
            error ? "border-wine-bright/40 bg-wine/10 text-wine-bright" : "border-green-500/40 bg-green-900/20 text-green-200"
          }`}
        >
          {error || notice}
        </p>
      )}

      {/* 1. Crear / editar */}
      <section aria-labelledby="codes-crear">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="codes-crear" className="font-display text-2xl text-gold-pale">1. Tus códigos</h2>
          {!form && (
            <button type="button" className={mainBtn} onClick={() => setForm({ ...EMPTY_FORM })}>
              Crear un código
            </button>
          )}
        </div>

        {form && (
          <form onSubmit={onSubmit} className="mt-5 space-y-5 rounded-2xl border border-gold/30 bg-noir-surface2/40 p-5">
            <h3 className="font-display text-xl text-gold-pale">{form.id ? `Editar ${form.code}` : "Nuevo código"}</h3>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="code-percent">Descuento (%)</label>
                <input
                  id="code-percent"
                  className={inputClass}
                  inputMode="numeric"
                  value={form.percent}
                  onChange={(e) => setForm({ ...form, percent: e.target.value.replace(/[^0-9]/g, "").slice(0, 2) })}
                  placeholder="Ej.: 15"
                  required
                />
                <p className={hintClass}>Entre 1 y 90. Se suma al descuento de campaña y al de miembro (el total nunca pasa de 90 %).</p>
              </div>
              <div>
                <label className={labelClass} htmlFor="code-text">Código</label>
                <input
                  id="code-text"
                  className={`${inputClass} uppercase tracking-widest`}
                  value={form.code}
                  disabled={Boolean(form.id)}
                  onChange={(e) => setForm({ ...form, code: e.target.value.replace(/[^A-Za-z0-9\s-]/g, "").slice(0, 20) })}
                  placeholder="Déjalo vacío: el sistema crea uno seguro"
                  autoComplete="off"
                  spellCheck={false}
                />
                <p className={hintClass}>
                  {form.id
                    ? "El texto de un código no se cambia: si necesitas otro, crea uno nuevo."
                    : "Vacío = se crea uno corto de 6 letras y números al azar (imposible de adivinar). Si prefieres escribir el tuyo, usa de 4 a 16 letras o números; los al azar son más seguros."}
                </p>
              </div>
              <div>
                <label className={labelClass} htmlFor="code-max">Máximo de usos (opcional)</label>
                <input
                  id="code-max"
                  className={inputClass}
                  inputMode="numeric"
                  value={form.maxUses}
                  onChange={(e) => setForm({ ...form, maxUses: e.target.value.replace(/[^0-9]/g, "").slice(0, 6) })}
                  placeholder="Ej.: 50 (vacío = sin tope)"
                />
                <p className={hintClass}>Pasado ese número, el código deja de funcionar solo.</p>
              </div>
              <div>
                <label className={labelClass} htmlFor="code-note">Red social o lugar donde lo vas a usar</label>
                <input
                  id="code-note"
                  className={inputClass}
                  value={form.note}
                  maxLength={120}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="Ej.: Instagram, YouTube, TikTok…"
                />
                <p className={hintClass}>Solo la ves tú. Se muestra bien visible en la lista y en Estadísticas.</p>
              </div>
              <div>
                <label className={labelClass} htmlFor="code-start">Empieza (opcional)</label>
                <input id="code-start" type="datetime-local" className={inputClass} value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
              </div>
              <div>
                <label className={labelClass} htmlFor="code-end">Termina (opcional)</label>
                <input id="code-end" type="datetime-local" className={inputClass} value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
                <p className={hintClass}>Hora de Argentina. Sin fecha de fin, vale hasta que lo apagues.</p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 font-ui text-sm text-gold-pale">
                <input type="checkbox" checked={form.onePerPerson} onChange={(e) => setForm({ ...form, onePerPerson: e.target.checked })} />
                Una sola vez por persona (por correo)
              </label>
              <label className="flex items-center gap-2 font-ui text-sm text-gold-pale">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                Código encendido
              </label>
            </div>

            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={busy} className={mainBtn}>
                {busy ? "Guardando…" : form.id ? "Guardar cambios" : "Crear código"}
              </button>
              <button type="button" disabled={busy} className={smallBtn} onClick={() => setForm(null)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        {codes.length === 0 ? (
          <p className="mt-5 font-body text-lg text-gold-pale/80">Todavía no creaste ningún código.</p>
        ) : (
          <ul className="mt-5 space-y-3">
            {codes.map((c) => {
              const st = STATUS_LABEL[c.status];
              return (
                <li key={c.id} className="rounded-2xl border border-gold/25 bg-noir-surface2/40 p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-lg border border-dashed border-gold px-3 py-1 font-display text-xl tracking-[0.2em] text-gold-bright">{c.code}</span>
                    <span className="font-ui text-lg font-medium text-gold-pale">−{c.percent}%</span>
                    <span className={`rounded-full px-2.5 py-0.5 font-ui text-[11px] font-medium ${st.cls}`}>{st.text}</span>
                    <button type="button" className={smallBtn} onClick={() => copy(c)}>
                      {copiedId === c.id ? "¡Copiado!" : "Copiar"}
                    </button>
                  </div>
                  <p className="mt-3">
                    {c.note ? (
                      <span className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-1.5 font-ui text-sm font-semibold text-noir-bg">
                        <span aria-hidden="true">📣</span> Para: {c.note}
                      </span>
                    ) : (
                      <span className="inline-block rounded-full border border-dashed border-gold/40 px-4 py-1.5 font-ui text-sm text-gold-dim">
                        Sin red asignada: edítalo y escribe en qué red lo usas
                      </span>
                    )}
                  </p>
                  <p className="mt-2 font-ui text-xs leading-relaxed text-gold-dim">
                    Usos: {c.usedCount}
                    {c.maxUses !== null ? ` de ${c.maxUses}` : ""} ({c.paidCount} pagados; el resto son pagos iniciados que aún no se completaron)
                    {" · "}
                    {c.onePerPerson ? "una vez por persona" : "sin límite por persona"}
                    {c.startsAt ? ` · desde ${formatAdminDate(c.startsAt)}` : ""}
                    {c.endsAt ? ` · hasta ${formatAdminDate(c.endsAt)}` : ""}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={busy} className={smallBtn} onClick={() => toggleActive(c)}>
                      {c.active ? "Apagar" : "Encender"}
                    </button>
                    <button type="button" disabled={busy} className={smallBtn} onClick={() => edit(c)}>
                      Editar
                    </button>
                    <button type="button" disabled={busy} className={smallBtn} onClick={() => remove(c)}>
                      Borrar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 2. Banner del final de los artículos */}
      <section aria-labelledby="codes-banner">
        <h2 id="codes-banner" className="font-display text-2xl text-gold-pale">2. Banner al final de los artículos</h2>
        <p className="mb-5 mt-1 max-w-3xl font-ui text-sm text-gold-dim">
          Muestra uno de tus códigos al terminar cada artículo («si llegaste hasta aquí, tienes un descuento»). Cuando el código se apaga,
          vence o se agota, el banner desaparece solo.
        </p>
        <form onSubmit={saveBanner} className="space-y-5 rounded-2xl border border-gold/30 bg-noir-surface2/40 p-5">
          <label className="flex items-center gap-2 font-ui text-sm text-gold-pale">
            <input type="checkbox" checked={bn.enabled} onChange={(e) => setBn({ ...bn, enabled: e.target.checked })} />
            Mostrar el banner en los artículos
          </label>

          <div>
            <label className={labelClass} htmlFor="bn-code">Código que se muestra</label>
            <select id="bn-code" className={inputClass} value={bn.codeId} onChange={(e) => setBn({ ...bn, codeId: e.target.value })}>
              <option value="">— Elige un código —</option>
              {codes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · −{c.percent}% · {STATUS_LABEL[c.status].text}
                </option>
              ))}
            </select>
            {chosen && chosen.status !== "active" && (
              <p className="mt-1.5 font-ui text-xs text-wine-bright">Este código no está funcionando ahora, así que el banner no se verá hasta que lo esté.</p>
            )}
          </div>

          <div>
            <label className={labelClass} htmlFor="bn-title">Título</label>
            <input
              id="bn-title"
              className={inputClass}
              value={bn.title}
              maxLength={BANNER_TEXT_LIMITS.title}
              onChange={(e) => setBn({ ...bn, title: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="bn-text">Mensaje</label>
            <textarea
              id="bn-text"
              rows={3}
              className={inputClass}
              value={bn.text}
              maxLength={BANNER_TEXT_LIMITS.text}
              onChange={(e) => setBn({ ...bn, text: e.target.value })}
            />
            <p className={hintClass}>
              Escribe <strong>{"{porcentaje}"}</strong> donde quieras que aparezca el descuento del código (por ejemplo «obtén un {"{porcentaje}"} % de descuento»).
            </p>
          </div>

          <button type="submit" disabled={busy} className={mainBtn}>
            {busy ? "Guardando…" : "Guardar banner"}
          </button>
        </form>
      </section>
    </div>
  );
}
