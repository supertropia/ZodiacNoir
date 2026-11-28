"use client";

import { useState, type FormEvent } from "react";
import { combineDiscountPct, discountedUsd } from "@/lib/discount-math";
import { formatUsdAmount } from "@/lib/pricing";
import { TurnstileWidget, turnstileOn } from "@/components/TurnstileWidget";

/** Código ya comprobado por el servidor. El precio final lo vuelve a calcular el servidor al cobrar. */
export type AppliedDiscount = { code: string; pct: number; email: string };

// Campo «¿Tienes un código de descuento?». Lo que se escribe viaja solo al servidor, que es el que decide
// si es válido (acá nunca se guarda ni se adivina nada). Solo acepta letras y números.
export function DiscountCodeInput({
  kind,
  refId,
  listUsd,
  basePct,
  email,
  askEmail = false,
  value,
  onChange,
}: {
  kind: "product" | "reading";
  /** Producto: su id. Lectura: la clave del servicio. */
  refId: string;
  /** Precio de lista en dólares. */
  listUsd: number;
  /** Descuentos que ya se aplican sin el código (campaña y miembro, sumados). */
  basePct: number;
  /** Correo ya conocido (lecturas: el del formulario). */
  email?: string;
  /** Pide el correo en este mismo campo (visitantes sin sesión que compran un PDF). */
  askEmail?: boolean;
  value: AppliedDiscount | null;
  onChange: (next: AppliedDiscount | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [mail, setMail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);

  const apply = async (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setError("");
    const cleanCode = code.trim();
    if (!cleanCode) {
      setError("Escribe tu código.");
      return;
    }
    const sendEmail = (askEmail ? mail : email ?? "").trim();
    if (askEmail && !sendEmail) {
      setError("Escribe tu correo: cada código se puede usar una vez por persona.");
      return;
    }
    if (turnstileOn && !turnstileToken) {
      setError("Un momento: estamos comprobando que eres una persona. Inténtalo de nuevo en unos segundos.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/codigos/validar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleanCode, kind, refId, email: sendEmail || undefined, turnstileToken }),
      });
      const data = await res.json().catch(() => ({}));
      // El código de verificación sirve una sola vez: se pide uno nuevo para el próximo intento.
      setTurnstileToken("");
      setTurnstileReset((n) => n + 1);
      if (!res.ok || !data?.ok) {
        setError(typeof data?.error === "string" ? data.error : "Este código no es válido o ya no está disponible.");
        return;
      }
      onChange({ code: String(data.code), pct: Number(data.pct) || 0, email: sendEmail });
      setCode("");
    } catch {
      setError("No pudimos comprobar el código. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  if (value) {
    const total = discountedUsd(listUsd, combineDiscountPct(basePct, value.pct));
    return (
      <div className="rounded-lg border border-green-500/40 bg-green-900/20 px-3 py-2.5 font-ui text-xs text-green-200" role="status">
        <p>
          Código <strong className="tracking-widest">{value.code}</strong> aplicado: −{value.pct}%.
        </p>
        <p className="mt-0.5">
          Total con tu código: <strong className="text-sm">{formatUsdAmount(total)}</strong>
        </p>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="mt-1.5 underline underline-offset-2 hover:text-green-100"
        >
          Quitar código
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="focus-ring flex w-full items-center justify-between gap-3 rounded-xl border-2 border-dashed border-gold/70 bg-gold/10 px-4 py-3 text-left transition hover:border-gold hover:bg-gold/20"
      >
        <span className="flex items-center gap-3">
          <span aria-hidden="true" className="text-2xl leading-none">
            🎟️
          </span>
          <span>
            <span className="block font-ui text-sm font-bold text-gold-pale">¿Tienes un código de descuento?</span>
            <span className="block font-ui text-xs text-gold-dim">Toca aquí para escribirlo</span>
          </span>
        </span>
        <span aria-hidden="true" className="font-ui text-lg font-bold text-gold">
          →
        </span>
      </button>
    );
  }

  return (
    <div className="rounded-xl border-2 border-gold/60 bg-gold/10 p-4">
      <label className="mb-2 block font-ui text-sm font-bold text-gold-pale" htmlFor={`code-${kind}-${refId}`}>
        Código de descuento
      </label>
      {/* Es un grupo y no un <form> porque este campo vive dentro de otros formularios (el pedido de lecturas). */}
      <div className="space-y-2">
        {askEmail && (
          <input
            type="email"
            value={mail}
            onChange={(e) => setMail(e.target.value.slice(0, 160))}
            placeholder="Tu correo"
            autoComplete="email"
            maxLength={160}
            className="w-full rounded-lg border border-gold/25 bg-transparent px-3 py-2 font-ui text-sm text-gold-pale placeholder:text-gold-dim/60 focus:border-gold focus:outline-none"
          />
        )}
        <div className="flex gap-2">
          <input
            id={`code-${kind}-${refId}`}
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^A-Za-z0-9\s-]/g, "").slice(0, 24).toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === "Enter") apply(e as unknown as FormEvent);
            }}
            placeholder="Ej.: K7M2QX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={24}
            aria-describedby={error ? `code-error-${kind}-${refId}` : undefined}
            className="min-w-0 flex-1 rounded-lg border border-gold/25 bg-transparent px-3 py-2 font-ui text-sm uppercase tracking-widest text-gold-pale placeholder:normal-case placeholder:tracking-normal placeholder:text-gold-dim/60 focus:border-gold focus:outline-none"
          />
          <button
            type="button"
            disabled={busy}
            onClick={(e) => apply(e as unknown as FormEvent)}
            className="focus-ring shrink-0 rounded-lg border border-gold/50 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold hover:bg-gold/10 disabled:opacity-50"
          >
            {busy ? "Comprobando…" : "Aplicar"}
          </button>
        </div>
        <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileReset} />
      </div>
      <p className="mt-2 font-ui text-[11px] leading-snug text-gold-dim">
        {kind === "product"
          ? "Vale solo para los PDF descargables de esta tienda, no para compras en Amazon."
          : "Vale para las lecturas de Zodiac Noir."}
      </p>
      {error && (
        <p id={`code-error-${kind}-${refId}`} role="alert" className="mt-2 font-ui text-xs text-wine-bright">
          {error}
        </p>
      )}
    </div>
  );
}
