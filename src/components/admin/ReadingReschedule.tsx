"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const REASONS = [
  "Indisposición de la autora",
  "Enfermedad o accidente de un familiar",
  "Corte de energía eléctrica o de internet",
  "Desastre natural u otra fuerza mayor",
  "Rectificación de datos solicitada por el cliente",
];

// Reprogramar la fecha de entrega de un pedido: queda registrada en la constancia de entrega.
// No manda correos: al cliente le avisas tú desde tu correo.
export function ReadingReschedule({ orderId, rescheduled }: { orderId: string; rescheduled: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [reasonKey, setReasonKey] = useState(REASONS[0]);
  const [other, setOther] = useState("");
  const [notified, setNotified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const send = async (payload: Record<string, unknown>) => {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/lecturas/${orderId}/reprogramar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo guardar.");
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  const fieldClass =
    "focus-ring w-full rounded-xl border border-gold/40 bg-transparent px-3 py-2 font-ui text-sm text-current placeholder:text-gold-dim focus:border-gold";

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="focus-ring font-ui text-xs uppercase tracking-wide text-gold underline hover:text-gold-bright"
        >
          {open ? "Cerrar" : rescheduled ? "Cambiar la reprogramación" : "Reprogramar la entrega"}
        </button>
        {rescheduled && (
          <button
            type="button"
            disabled={loading}
            onClick={() => send({ clear: true })}
            className="focus-ring font-ui text-xs text-gold-dim underline hover:text-gold disabled:opacity-50"
          >
            Quitar la reprogramación
          </button>
        )}
      </div>
      {open && (
        <div className="mt-3 space-y-3 rounded-xl border border-gold/20 bg-noir-bg/40 p-4">
          <div>
            <label className="mb-1 block font-ui text-xs uppercase tracking-wide text-gold-dim" htmlFor={`rs-date-${orderId}`}>
              Nueva fecha de entrega
            </label>
            <input id={`rs-date-${orderId}`} type="date" value={date} onChange={(e) => setDate(e.target.value)} className={fieldClass} />
          </div>
          <div>
            <label className="mb-1 block font-ui text-xs uppercase tracking-wide text-gold-dim" htmlFor={`rs-reason-${orderId}`}>
              Motivo
            </label>
            <select id={`rs-reason-${orderId}`} value={reasonKey} onChange={(e) => setReasonKey(e.target.value)} className={fieldClass}>
              {REASONS.map((r) => (
                <option key={r} value={r} className="text-black">
                  {r}
                </option>
              ))}
              <option value="__otro" className="text-black">
                Otro motivo…
              </option>
            </select>
            {reasonKey === "__otro" && (
              <input
                type="text"
                value={other}
                onChange={(e) => setOther(e.target.value)}
                maxLength={300}
                placeholder="Escribe el motivo"
                className={`${fieldClass} mt-2`}
              />
            )}
          </div>
          <label className="flex cursor-pointer items-start gap-2 font-ui text-xs leading-relaxed text-gold-pale/85">
            <input
              type="checkbox"
              checked={notified}
              onChange={(e) => setNotified(e.target.checked)}
              className="focus-ring mt-0.5 h-4 w-4 shrink-0 accent-[#C9A24B]"
            />
            <span>Ya le avisé a la persona por correo (queda anotada la fecha de hoy como fecha de notificación).</span>
          </label>
          <button
            type="button"
            disabled={loading}
            onClick={() => send({ newDate: date, reason: reasonKey === "__otro" ? other : reasonKey, notified })}
            className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-50"
          >
            {loading ? "Guardando…" : "Guardar reprogramación"}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 font-ui text-xs text-wine-bright">
          {error}
        </p>
      )}
    </div>
  );
}
