"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useCart } from "@/components/cart/CartProvider";
import { PromoBar } from "@/components/cart/PromoBar";
import { PaypalButton } from "@/components/PaypalButton";
import { BrandLabel, MERCADOPAGO_BUTTON_CLASS } from "@/components/PaymentBrand";
import type { PaypalVisibility } from "@/lib/paypal-access";
import { FX_NOTE, formatArsAmount, formatUsdAmount } from "@/lib/pricing";
import { CART_PAY_METHOD_KEY, type CartLineView, type CartSummaryView } from "@/lib/cart-shared";
import { readRememberChoice, saveRememberChoice } from "@/lib/remember-device";
import { TurnstileWidget, turnstileOn } from "@/components/TurnstileWidget";
import { NewsletterOptinCheckbox } from "@/components/NewsletterOptinCheckbox";

type Method = "mercadopago" | "paypal";
type AppliedCode = { code: string; pct: number; email: string };

const NOTICES: Record<string, string> = {
  error: "No pudimos confirmar tu pago. Si te cobraron, escríbenos y lo resolvemos enseguida.",
  cancelado: "Cancelaste el pago. Tu carrito sigue esperándote.",
};

// Pantalla del carrito: productos, precios finales, código de descuento y medio de pago (se elige recién acá).
export function CartView({
  paypal,
  loggedIn,
  email,
  isAdmin,
  notice,
}: {
  paypal: PaypalVisibility;
  loggedIn: boolean;
  email: string | null;
  isAdmin: boolean;
  notice: string | null;
}) {
  const { ids, remove, ready, visibility, now } = useCart();
  const [summary, setSummary] = useState<CartSummaryView | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [code, setCode] = useState<AppliedCode | null>(null);
  const [method, setMethod] = useState<Method>("mercadopago");
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState("");
  // Solo administración: pagar con el PayPal de juguete (sin dinero real).
  const [paypalTest, setPaypalTest] = useState(false);

  const paypalAvailable = paypal !== "hidden";

  // Recuerda el medio de pago elegido la última vez en este navegador.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CART_PAY_METHOD_KEY);
      if (saved === "paypal" || saved === "mercadopago") setMethod(saved);
    } catch {
      // Sin almacenamiento: queda el medio por defecto.
    }
  }, []);
  const chooseMethod = (next: Method) => {
    setMethod(next);
    try {
      window.localStorage.setItem(CART_PAY_METHOD_KEY, next);
    } catch {
      // Se usa igual en esta visita.
    }
  };
  const activeMethod: Method = method === "paypal" && !paypalAvailable ? "mercadopago" : method;

  // Pide al servidor los precios finales cada vez que cambia el carrito o el código.
  const load = useCallback(async () => {
    if (ids.length === 0) {
      setSummary(null);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/carrito/resumen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, codePct: code?.pct ?? 0 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.summary) throw new Error(data?.error || "No pudimos calcular tu carrito.");
      setSummary(data.summary as CartSummaryView);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "No pudimos calcular tu carrito.");
    } finally {
      setLoading(false);
    }
  }, [ids, code?.pct]);

  useEffect(() => {
    if (ready) void load();
  }, [ready, load]);

  const payWithMercadoPago = async () => {
    setPayLoading(true);
    setPayError("");
    try {
      const res = await fetch("/api/carrito/mercadopago", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, code: code?.code, email: code?.email || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) throw new Error(data?.error || "No se pudo iniciar el pago.");
      window.location.href = data.url;
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "No se pudo iniciar el pago.");
      setPayLoading(false);
      void load();
    }
  };

  const lines = summary?.lines ?? [];
  const payable = lines.filter((l) => l.status === "ok");
  const firstPayableId = payable[0]?.id ?? null;
  const hasListDiscount = summary ? summary.listUsd - summary.totalUsd > 0.004 : false;

  if (!ready) {
    return <p className="mx-auto max-w-5xl px-5 py-16 font-ui text-sm text-gold-dim">Cargando tu carrito…</p>;
  }

  return (
    <section className="mx-auto max-w-5xl px-5 py-12">
      <h1 className="font-display text-3xl text-gold-pale sm:text-4xl">Tu carrito</h1>
      {visibility === "preview" && (
        <p className="mt-2 font-ui text-xs text-gold-dim">Vista previa: solo la administración ve el carrito por ahora.</p>
      )}
      {notice && NOTICES[notice] && (
        <p role="alert" className="mt-4 rounded-xl border border-wine-bright/40 bg-wine-bright/10 px-4 py-3 font-ui text-sm text-gold-pale">
          {NOTICES[notice]}
        </p>
      )}

      {ids.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-gold/25 bg-noir-surface/50 p-8 text-center">
          <p className="font-body text-xl text-gold-pale/90">Tu carrito está vacío.</p>
          <Link
            href="/tienda"
            className="focus-ring mt-5 inline-block rounded-full bg-gold px-6 py-3 font-ui text-sm font-medium uppercase tracking-wide text-noir-bg hover:bg-gold-bright"
          >
            Ir a la tienda
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
          <div>
            {loadError && (
              <p role="alert" className="mb-4 font-ui text-sm text-wine-bright">
                {loadError}{" "}
                <button type="button" onClick={() => void load()} className="underline">
                  Reintentar
                </button>
              </p>
            )}
            {!summary && loading && <p className="font-ui text-sm text-gold-dim">Calculando precios…</p>}
            <ul className="space-y-4">
              {lines.map((line) => (
                <CartLine key={line.id} line={line} now={now} onRemove={() => remove(line.id)} />
              ))}
            </ul>
            <Link href="/tienda" className="focus-ring mt-6 inline-block font-ui text-sm text-gold underline underline-offset-2 hover:text-gold-bright">
              ← Seguir comprando
            </Link>
          </div>

          <aside className="rounded-2xl border border-gold/30 bg-noir-surface/60 p-5 lg:sticky lg:top-24">
            <h2 className="font-display text-xl text-gold-pale">Resumen</h2>
            {summary && payable.length > 0 ? (
              <div className="mt-3 space-y-1 font-ui text-sm text-gold-pale/90">
                <p className="flex justify-between gap-3">
                  <span>
                    {payable.length} {payable.length === 1 ? "producto" : "productos"}
                  </span>
                  {hasListDiscount && <span className="text-gold-dim line-through">{formatUsdAmount(summary.listUsd)}</span>}
                </p>
                {hasListDiscount && (
                  <p className="flex justify-between gap-3 text-gold">
                    <span>Descuentos</span>
                    <span>−{formatUsdAmount(Math.round((summary.listUsd - summary.totalUsd) * 100) / 100)}</span>
                  </p>
                )}
                <p className="flex items-baseline justify-between gap-3 border-t border-gold/20 pt-2 text-lg font-medium text-gold-pale">
                  <span>Total</span>
                  <span>{formatUsdAmount(summary.totalUsd)}</span>
                </p>
                <p className="text-[11px] leading-snug text-gold-dim">
                  {summary.totalArs ? `≈ ${formatArsAmount(summary.totalArs)} con Mercado Pago. ${FX_NOTE}` : FX_NOTE}
                </p>
              </div>
            ) : (
              <p className="mt-3 font-ui text-sm text-gold-dim">{loading ? "Calculando…" : "No hay productos para pagar."}</p>
            )}

            {summary && payable.length > 0 && (
              <>
                {loggedIn ? (
                  <>
                    <CodeBox
                      firstProductId={firstPayableId}
                      email={email ?? ""}
                      value={code}
                      onChange={setCode}
                    />

                    <fieldset className="mt-5">
                      <legend className="font-ui text-xs uppercase tracking-wide text-gold-dim">Elige cómo pagar</legend>
                      <div className="mt-2 grid gap-2">
                        <MethodCard
                          checked={activeMethod === "mercadopago"}
                          onSelect={() => chooseMethod("mercadopago")}
                          title="Mercado Pago"
                          detail={summary.totalArs ? `En pesos argentinos · ${formatArsAmount(summary.totalArs)}` : "En pesos argentinos"}
                        />
                        {paypalAvailable && (
                          <MethodCard
                            checked={activeMethod === "paypal"}
                            onSelect={() => chooseMethod("paypal")}
                            title="PayPal"
                            detail={`En dólares · ${formatUsdAmount(summary.totalUsd)}`}
                          />
                        )}
                      </div>
                    </fieldset>

                    <div className="mt-4">
                      {activeMethod === "mercadopago" ? (
                        <button type="button" disabled={payLoading} onClick={payWithMercadoPago} className={MERCADOPAGO_BUTTON_CLASS}>
                          <BrandLabel brand="mercadopago">{payLoading ? "Redirigiendo…" : "Pagar con Mercado Pago"}</BrandLabel>
                        </button>
                      ) : (
                        <PaypalButton
                          endpoint="/api/carrito/paypal"
                          body={{ ids, code: code?.code, email: code?.email || undefined, test: isAdmin && paypalTest ? true : undefined }}
                          visibility={paypal}
                          label={isAdmin && paypalTest ? "Pagar con PayPal (PRUEBA)" : "Pagar con PayPal"}
                        />
                      )}
                      {isAdmin && activeMethod === "paypal" && (
                        <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 font-ui text-xs text-gold-pale">
                          <input type="checkbox" checked={paypalTest} onChange={(e) => setPaypalTest(e.target.checked)} className="mt-0.5 h-4 w-4 accent-gold" />
                          <span>
                            Solo administración: pagar con el PayPal de juguete (sin dinero real). La compra queda registrada como una venta normal.
                          </span>
                        </label>
                      )}
                      {payError && (
                        <p role="alert" className="mt-2 font-ui text-xs text-wine-bright">
                          {payError}
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="mt-5 rounded-xl border border-gold/30 bg-gold/10 p-4">
                    <p className="font-ui text-sm font-medium text-gold-pale">Ingresa para pagar</p>
                    <p className="mt-1 font-ui text-xs leading-snug text-gold-pale/80">
                      Tu carrito se guarda en tu cuenta y los PDF te llegan a tu correo. Tarda menos de un minuto.
                    </p>
                    <NewsletterOptinCheckbox className="mt-3" />
                    <div className="mt-3 grid gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          saveRememberChoice(readRememberChoice());
                          signIn("google", { callbackUrl: "/carrito" });
                        }}
                        className="focus-ring rounded-full border border-gold/40 bg-noir-surface px-4 py-2.5 font-ui text-sm text-gold-pale hover:border-gold hover:bg-gold/10"
                      >
                        Continuar con Google
                      </button>
                      <Link
                        href="/ingresar?volver=%2Fcarrito"
                        className="focus-ring rounded-full bg-gold px-4 py-2.5 text-center font-ui text-sm font-medium text-noir-bg hover:bg-gold-bright"
                      >
                        Ingresar con mi correo
                      </Link>
                    </div>
                  </div>
                )}

                <p className="mt-4 font-ui text-[11px] leading-snug text-gold-dim">
                  Los descuentos y códigos valen solo para los PDF descargables de esta tienda (no para Amazon, membresías ni lecturas).
                  El precio final se confirma al pagar: si una oferta termina antes, el precio vuelve al de lista.
                </p>
              </>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}

function CartLine({ line, now, onRemove }: { line: CartLineView; now: () => number; onRemove: () => void }) {
  const ok = line.status === "ok";
  const discounted = ok && line.unitUsd < line.listUsd - 0.004;
  // Una oferta ya vencida (según el servidor) no se muestra: el precio que llega ya es el de lista.
  const showPromo = ok && line.campaign?.endsAt && new Date(line.campaign.endsAt).getTime() > now();
  return (
    <li className="rounded-2xl border border-gold/25 bg-noir-surface/50 p-4">
      <div className="flex gap-4">
        {line.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={line.coverImage} alt="" className="h-24 w-20 shrink-0 rounded-lg object-cover" />
        ) : (
          <div className="h-24 w-20 shrink-0 rounded-lg bg-gold/10" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1">
          {line.slug ? (
            <Link href={`/tienda/${line.slug}`} className="font-display text-lg text-gold-pale hover:text-gold">
              {line.title}
            </Link>
          ) : (
            <p className="font-display text-lg text-gold-pale">{line.title}</p>
          )}
          {line.status === "owned" && (
            <p className="mt-1 font-ui text-sm text-gold">Ya compraste este PDF: puedes descargarlo desde Mi cuenta. No hace falta pagarlo de nuevo.</p>
          )}
          {line.status === "unavailable" && (
            <p className="mt-1 font-ui text-sm text-wine-bright">Este producto ya no está disponible. Quítalo del carrito para continuar.</p>
          )}
          {ok && (
            <div className="mt-1.5">
              {discounted && (
                <p className="font-ui text-xs text-gold-dim">
                  Precio de lista: <span className="line-through">{formatUsdAmount(line.listUsd)}</span> · −{line.totalPct}%
                </p>
              )}
              <p className="font-ui text-lg font-medium text-gold-pale">{formatUsdAmount(line.unitUsd)}</p>
              {line.memberPct > 0 && (
                <p className="font-ui text-xs font-semibold text-[#6B4300]">Incluye tu descuento de miembro: {line.memberPct}%</p>
              )}
              {line.codePct > 0 && <p className="font-ui text-[11px] text-green-300">Incluye tu código: −{line.codePct}%</p>}
            </div>
          )}
          {showPromo && line.campaign && <PromoBar name={line.campaign.name} endsAt={line.campaign.endsAt as string} className="mt-2" />}
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="focus-ring h-fit shrink-0 rounded-full border border-gold/30 px-3 py-1.5 font-ui text-xs text-gold-pale hover:border-wine-bright hover:text-wine-bright"
          aria-label={`Quitar ${line.title} del carrito`}
        >
          Quitar
        </button>
      </div>
    </li>
  );
}

function MethodCard({ checked, onSelect, title, detail }: { checked: boolean; onSelect: () => void; title: string; detail: string }) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 transition ${
        checked ? "border-gold bg-gold/15" : "border-gold/25 hover:border-gold/60"
      }`}
    >
      <input type="radio" name="metodo-de-pago" checked={checked} onChange={onSelect} className="h-4 w-4 accent-gold" />
      <span>
        <span className="block font-ui text-sm font-medium text-gold-pale">{title}</span>
        <span className="block font-ui text-xs text-gold-dim">{detail}</span>
      </span>
    </label>
  );
}

// «¿Tienes un código de descuento?». El código viaja solo al servidor, que es el que decide si es válido;
// al pagar se vuelve a comprobar.
function CodeBox({
  firstProductId,
  email,
  value,
  onChange,
}: {
  firstProductId: string | null;
  email: string;
  value: AppliedCode | null;
  onChange: (next: AppliedCode | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);

  const apply = async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy || !firstProductId) return;
    const clean = text.trim();
    if (!clean) {
      setError("Escribe tu código.");
      return;
    }
    if (turnstileOn && !turnstileToken) {
      setError("Un momento: estamos comprobando que eres una persona. Inténtalo de nuevo en unos segundos.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/codigos/validar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, kind: "product", refId: firstProductId, email: email || undefined, turnstileToken }),
      });
      const data = await res.json().catch(() => ({}));
      // El código de verificación sirve una sola vez: se pide uno nuevo para el próximo intento.
      setTurnstileToken("");
      setTurnstileReset((n) => n + 1);
      if (!res.ok || !data?.ok) {
        setError(typeof data?.error === "string" ? data.error : "Este código no es válido o ya no está disponible.");
        return;
      }
      onChange({ code: String(data.code), pct: Number(data.pct) || 0, email });
      setText("");
    } catch {
      setError("No pudimos comprobar el código. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  if (value) {
    return (
      <div className="mt-5 rounded-lg border border-green-500/40 bg-green-900/20 px-3 py-2.5 font-ui text-xs text-green-200" role="status">
        <p>
          Código <strong className="tracking-widest">{value.code}</strong> aplicado: −{value.pct}%.
        </p>
        <button type="button" onClick={() => onChange(null)} className="mt-1 underline underline-offset-2 hover:text-green-100">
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
        className="focus-ring mt-5 flex w-full items-center justify-between gap-3 rounded-xl border-2 border-dashed border-gold/70 bg-gold/10 px-4 py-3 text-left transition hover:border-gold hover:bg-gold/20"
      >
        <span className="font-ui text-sm font-bold text-gold-pale">¿Tienes un código de descuento?</span>
        <span aria-hidden="true" className="font-ui text-lg font-bold text-gold">
          →
        </span>
      </button>
    );
  }

  return (
    <div className="mt-5 rounded-xl border-2 border-gold/60 bg-gold/10 p-4">
      <label htmlFor="cart-code" className="mb-2 block font-ui text-sm font-bold text-gold-pale">
        Código de descuento
      </label>
      <div className="flex gap-2">
        <input
          id="cart-code"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value.replace(/[^A-Za-z0-9\s-]/g, "").slice(0, 24).toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === "Enter") void apply();
          }}
          placeholder="Ej.: K7M2QX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={24}
          className="min-w-0 flex-1 rounded-lg border border-gold/25 bg-transparent px-3 py-2 font-ui text-sm uppercase tracking-widest text-gold-pale placeholder:normal-case placeholder:tracking-normal placeholder:text-gold-dim/60 focus:border-gold focus:outline-none"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void apply()}
          className="focus-ring shrink-0 rounded-lg border border-gold/50 px-4 py-2 font-ui text-xs uppercase tracking-wide text-gold hover:bg-gold/10 disabled:opacity-50"
        >
          {busy ? "Comprobando…" : "Aplicar"}
        </button>
      </div>
      <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileReset} />
      <p className="mt-2 font-ui text-[11px] leading-snug text-gold-dim">Vale solo para los PDF descargables de esta tienda, no para compras en Amazon.</p>
      {error && (
        <p role="alert" className="mt-2 font-ui text-xs text-wine-bright">
          {error}
        </p>
      )}
    </div>
  );
}
