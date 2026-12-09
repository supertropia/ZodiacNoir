"use client";

import { LecturaHero } from "@/components/lecturas/LecturaHero";
import { BTN_PRIMARY, BTN_SECONDARY, NOTE_BOX } from "@/lib/ui-buttons";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PAYPAL_BUTTON_CLASS, PreviewTag } from "@/components/PaypalButton";
import { BrandLabel, MERCADOPAGO_BUTTON_CLASS } from "@/components/PaymentBrand";
import { SampleViewer } from "@/components/lecturas/SampleViewer";
import { PdfSampleViewer } from "@/components/lecturas/PdfSampleViewer";
import { PaymentQr } from "@/components/lecturas/PaymentQr";
import type { PaypalVisibility } from "@/lib/paypal-access";
import { combineDiscountPct, discountedUsd, type MemberDiscountView } from "@/lib/discount-math";
import { DiscountCodeInput, type AppliedDiscount } from "@/components/DiscountCodeInput";
import {
  BIRTH_TIME_OPTIONS,
  READING_DELIVERY_WINDOW,
  READING_FOCUS_MAX,
  READING_FOCUS_OPTIONS,
  READING_PDF_NOTE_DEFAULT,
  formatArs,
  formatUsd,
  type BirthTimeMode,
  type ReadingFaqItem,
  type ReadingFormType,
  type ReadingServiceKey,
} from "@/lib/lecturas";

export type ShopService = {
  key: ReadingServiceKey;
  name: string;
  eyebrow: string;
  priceUsd: number;
  /** Precio en pesos al cambio de hoy (null si no hay cotización disponible). */
  priceArs: number | null;
  /** Precio en USD con el descuento de miembro (null si no hay descuento configurado). */
  memberPriceUsd: number | null;
  /** Precio en pesos con el descuento de miembro al cambio de hoy. */
  memberPriceArs: number | null;
  summary: string;
  description: string;
  includes: string[];
  idealFor: string;
  cta: string;
  formType: ReadingFormType;
  coverImage: string | null;
  coverImageAlt: string | null;
  sampleImages: string[];
  samplePages: string[];
  /** Aclaraciones sobre los PDF (null: se usa el texto estándar). */
  pdfNote: string | null;
  /** PDF de ejemplo de la carta (null: no se muestra el botón). */
  chartPdf: string | null;
  faq: ReadingFaqItem[];
};

const ABOUT_MAX = 1500;

/** Si el informe de ejemplo se cargó como un PDF (en vez de imágenes), devuelve su dirección. */
function samplePdfOf(pages: string[]): string | undefined {
  return pages.find((u) => /\.pdf($|[?#])/i.test(u));
}

const inputClass =
  "focus-ring w-full rounded-xl border border-gold/40 bg-transparent px-4 py-3 font-ui text-sm text-current placeholder:text-gold-dim focus:border-gold";
const labelClass = "mb-1 block font-ui text-xs uppercase tracking-wide text-gold-dim";

export function LecturasShop({
  services,
  initialService,
  defaultName,
  defaultEmail,
  currentYear,
  todayIso,
  rateLabel,
  paymentCancelled,
  paypal,
  memberDiscount,
  testMode = false,
  terms = null,
}: {
  services: ShopService[];
  initialService: ReadingServiceKey | null;
  defaultName: string;
  defaultEmail: string;
  currentYear: number;
  todayIso: string;
  rateLabel: string | null;
  paymentCancelled: boolean;
  /** Quién ve el botón de PayPal: nadie, solo la administración o todos. */
  paypal: PaypalVisibility;
  /** Descuento para miembros en lecturas y si esta persona ya lo recibe. */
  memberDiscount: MemberDiscountView;
  /** Modo prueba de la administración: precio USD 1 y pedido marcado como PRUEBA. */
  testMode?: boolean;
  /** Condiciones del servicio de lecturas vigentes (null si todavía no hay un PDF publicado). */
  terms?: { version: number; updatedLabel: string } | null;
}) {
  const [selected, setSelected] = useState<ReadingServiceKey | null>(initialService);
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [birthDate, setBirthDate] = useState("");
  const [timeMode, setTimeMode] = useState<BirthTimeMode>("exact");
  const [birthTime, setBirthTime] = useState("");
  const [birthPlace, setBirthPlace] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [about, setAbout] = useState("");
  const [solarYear, setSolarYear] = useState(currentYear);
  const [solarPlace, setSolarPlace] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [partnerDate, setPartnerDate] = useState("");
  const [partnerTimeMode, setPartnerTimeMode] = useState<BirthTimeMode>("exact");
  const [partnerTime, setPartnerTime] = useState("");
  const [partnerPlace, setPartnerPlace] = useState("");
  const [viewer, setViewer] = useState<{ title: string; images: string[]; fadeLast: boolean } | null>(null);
  const [pdfViewer, setPdfViewer] = useState<{ title: string; url: string; note?: string } | null>(null);
  const [consent, setConsent] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [signedName, setSignedName] = useState("");
  const [website, setWebsite] = useState(""); // trampa para bots: las personas no lo ven
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // Código de descuento escrito por la persona (ya comprobado por el servidor, que lo vuelve a comprobar al cobrar).
  const [code, setCode] = useState<AppliedDiscount | null>(null);
  // Con qué medio se está pagando: lo fija el botón que se toca antes de enviar el formulario.
  // "mercadopago-qr" cobra igual por Mercado Pago, pero muestra el código QR en vez de saltar al pago.
  const providerRef = useRef<"mercadopago" | "mercadopago-qr" | "paypal">("mercadopago");
  const [qrOrderId, setQrOrderId] = useState("");
  const [qrLink, setQrLink] = useState("");
  const [loadingProvider, setLoadingProvider] = useState<"mercadopago" | "mercadopago-qr" | "paypal">("mercadopago");
  const formRef = useRef<HTMLDivElement>(null);

  const service = services.find((s) => s.key === selected) ?? null;

  // Descuento de miembro: quien lo es paga el precio con descuento; el resto ve cuánto pagaría un miembro.
  const discountPct = memberDiscount.pct > 0 ? memberDiscount.pct : 0;
  const discountApplies = discountPct > 0 && memberDiscount.isMember;
  const payUsd = (s: ShopService) => {
    if (code) return discountedUsd(s.priceUsd, combineDiscountPct(discountApplies ? discountPct : 0, code.pct));
    return discountApplies && s.memberPriceUsd ? s.memberPriceUsd : s.priceUsd;
  };
  const payArs = (s: ShopService) => {
    // Con un código de descuento, el monto en pesos se calcula en proporción al precio en dólares.
    if (code) return s.priceArs ? Math.round((s.priceArs * payUsd(s)) / s.priceUsd) : null;
    return discountApplies && s.memberPriceUsd ? s.memberPriceArs : s.priceArs;
  };

  // Si se llega desde otra página con ?servicio=..., baja directo al formulario.
  useEffect(() => {
    if (initialService && formRef.current) {
      const timer = setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 250);
      return () => clearTimeout(timer);
    }
  }, [initialService]);

  const choose = (key: ReadingServiceKey) => {
    setSelected(key);
    setError("");
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!service || loading) return;
    setError("");
    setQrLink("");
    setLoadingProvider(providerRef.current);
    setLoading(true);
    try {
      const res = await fetch("/api/lecturas/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service: service.key,
          name,
          email,
          birthDate,
          birthTimeMode: timeMode,
          birthTime: timeMode === "unknown" ? "" : birthTime,
          birthPlace,
          focus: topics,
          about,
          solarYear: service.formType === "solar" || service.formType === "year" ? solarYear : undefined,
          solarPlace: service.formType === "solar" ? solarPlace : undefined,
          partnerName: service.formType === "synastry" ? partnerName : undefined,
          partnerBirthDate: service.formType === "synastry" ? partnerDate : undefined,
          partnerBirthTimeMode: service.formType === "synastry" ? partnerTimeMode : undefined,
          partnerBirthTime: service.formType === "synastry" ? (partnerTimeMode === "unknown" ? "" : partnerTime) : undefined,
          partnerBirthPlace: service.formType === "synastry" ? partnerPlace : undefined,
          consent,
          acceptReadingTerms: terms ? acceptTerms : undefined,
          signedName: terms ? signedName : undefined,
          website,
          test: testMode ? true : undefined,
          discountCode: code?.code,
          provider: providerRef.current === "paypal" ? "paypal" : "mercadopago",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || "No pudimos iniciar el pago. Inténtalo de nuevo en unos minutos.");
      }
      // Pago con código QR: se muestra el código en esta pantalla en vez de saltar a Mercado Pago.
      if (providerRef.current === "mercadopago-qr") {
        setQrLink(data.url);
        setQrOrderId(typeof data.orderId === "string" ? data.orderId : "");
        setLoading(false);
        return;
      }
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
      setLoading(false);
    }
  };

  return (
    <div>
      {testMode && (
        <div className="mb-8 rounded-2xl border border-gold bg-gold/10 p-5" role="note">
          <p className="font-ui text-xs uppercase tracking-widest2 text-gold-bright">Modo prueba · solo lo ves tú</p>
          <p className="mt-1 font-ui text-sm leading-relaxed text-gold-pale/90">
            Elige un servicio y completa el formulario como si fueras una clienta. Todo cuesta <strong>USD 1</strong> y el pedido queda
            marcado como PRUEBA: no cuenta como venta. Usa un correo tuyo para recibir la confirmación. El pago es real, así que
            se cobra ese dólar (luego puedes devolvértelo desde PayPal o Mercado Pago).
          </p>
        </div>
      )}

      {/* Banners de las lecturas: texto a la izquierda, medallón y tablet a la derecha */}
      {services.some((s) => s.coverImage) && (
        <div className="mx-auto mb-10 flex max-w-3xl flex-col gap-6">
          {services.map((s, serviceIndex) =>
            s.coverImage ? (
              <LecturaHero
                key={s.key}
                name={s.name}
                kicker={s.eyebrow}
                coverImage={s.coverImage}
                coverAlt={s.coverImageAlt || s.name}
                pageImage={s.sampleImages[2] ?? s.sampleImages[1] ?? s.sampleImages[0] ?? null}
                toneIndex={serviceIndex}
                onCta={() => choose(s.key)}
                ctaId={`lectura-pedir-cabecera:${s.key}`}
              />
            ) : null
          )}
        </div>
      )}

      {/* Tarjetas de los servicios */}
      <div className="grid gap-6 lg:grid-cols-2">
        {services.length === 0 && (
          <p className="font-body text-lg text-gold-pale/80">Pronto vas a poder elegir tu lectura acá.</p>
        )}
        {services.map((s) => {
          const active = s.key === selected;
          return (
            <article
              key={s.key}
              className={`flex flex-col rounded-3xl border bg-noir-surface/50 p-7 transition sm:p-8 ${
                active ? "border-gold shadow-[0_0_40px_rgba(201,162,75,0.18)]" : "border-gold/25 hover:border-gold/60"
              }`}
            >
              <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">{s.eyebrow}</p>
              <h3 className="mt-2 font-display text-2xl text-gold-pale sm:text-3xl">{s.name}</h3>

              <div className="mt-4">
                {discountApplies && s.memberPriceUsd ? (
                  <>
                    <p className="font-ui text-xs text-gold-dim">
                      Precio de lista: <span className="line-through">{formatUsd(s.priceUsd)}</span>
                    </p>
                    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-display text-4xl text-gold">{formatUsd(s.memberPriceUsd)}</span>
                      <span className="rounded-full border border-[#E5A93C]/70 bg-[#FBF1DB] px-3 py-1 font-ui text-xs font-bold text-[#6B4300]">
                        Tu descuento de miembro: {discountPct}%
                      </span>
                    </p>
                    {s.memberPriceArs ? (
                      <p className="mt-1 font-ui text-sm text-gold-pale/80">≈ {formatArs(s.memberPriceArs)} al cambio de hoy</p>
                    ) : null}
                  </>
                ) : (
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-display text-4xl text-gold">{formatUsd(s.priceUsd)}</span>
                    {s.priceArs ? (
                      <span className="font-ui text-sm text-gold-pale/80">≈ {formatArs(s.priceArs)} al cambio de hoy</span>
                    ) : null}
                  </p>
                )}
                {discountPct > 0 && !discountApplies && s.memberPriceUsd ? (
                  <p className={`mt-3 ${NOTE_BOX}`}>
                    <strong>Miembros pagan {formatUsd(s.memberPriceUsd)}</strong> ({discountPct}% de descuento).{" "}
                    {memberDiscount.loggedIn ? (
                      <>
                        Todavía no tienes una membresía activa.{" "}
                        <Link href="/membresia" className="font-bold underline underline-offset-2">Conoce Zodiac Noir Plus</Link>.
                      </>
                    ) : (
                      <>
                        Si ya eres miembro,{" "}
                        <Link href="/ingresar?volver=%2Flecturas" className="font-bold underline underline-offset-2">inicia sesión</Link>{" "}
                        para ver tu descuento.
                      </>
                    )}
                  </p>
                ) : null}
                {discountPct > 0 ? (
                  <p className="mt-2 font-ui text-xs leading-snug text-gold-pale/75">
                    El descuento de miembro se calcula sobre el precio de lista; en pesos, al dólar del día.
                  </p>
                ) : null}
              </div>

              <p className="mt-4 font-body text-lg leading-relaxed text-gold-pale/90">{s.summary}</p>
              <p className="mt-3 font-body text-base italic leading-relaxed text-gold-pale/75">{s.idealFor}</p>

              {/* El pedido va primero: es lo principal. Debajo, los ejemplos para mirar antes de decidir. */}
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => choose(s.key)}
                  data-cta={`lectura-pedir:${s.key}`}
                  aria-pressed={active}
                  className={BTN_PRIMARY}
                >
                  {active ? "Elegida · completa tus datos ↓" : s.cta}
                </button>
                <p className="mt-2.5 text-center font-ui text-xs leading-snug text-gold-pale/80">
                  Entrega por correo en un plazo de {READING_DELIVERY_WINDOW} desde la confirmación del pago
                </p>
              </div>

              {samplePdfOf(s.samplePages) || s.samplePages.length > 0 || s.chartPdf ? (
                <div className="mt-5 space-y-2.5 rounded-2xl border border-gold/25 bg-gold/5 p-4">
                  <p className="text-center font-ui text-xs font-bold uppercase tracking-[0.12em] text-gold-pale">¿Quieres ver cómo es antes de pedirla?</p>
                  {samplePdfOf(s.samplePages) ? (
                    <button
                      type="button"
                      onClick={() => setPdfViewer({ title: `Ejemplo de ${s.name}`, url: samplePdfOf(s.samplePages) as string })}
                      data-cta={`lectura-ejemplo:${s.key}`}
                      className={BTN_SECONDARY}
                    >
                      <EyeIcon />
                      Ver informe de ejemplo (PDF)*
                    </button>
                  ) : s.samplePages.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setViewer({ title: `Ejemplo de ${s.name}`, images: s.samplePages, fadeLast: true })}
                      data-cta={`lectura-ejemplo:${s.key}`}
                      className={BTN_SECONDARY}
                    >
                      <EyeIcon />
                      Ver informe de ejemplo*
                    </button>
                  ) : null}
                  {s.chartPdf ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPdfViewer({
                          title: `Ejemplo de la carta · ${s.name}`,
                          url: s.chartPdf as string,
                          note: "Este es un ejemplo con una persona ficticia. Tu carta se elabora para ti, a partir de tus datos de nacimiento.",
                        })
                      }
                      data-cta={`lectura-carta:${s.key}`}
                      className={BTN_SECONDARY}
                    >
                      <EyeIcon />
                      Ver ejemplo de la carta (PDF)*
                    </button>
                  ) : null}
                  <p className="text-center font-ui text-xs leading-snug text-gold-pale/80">Se abre aquí mismo, a pantalla completa, para leerlo con calma.</p>
                  <p className="text-center font-ui text-xs leading-snug text-gold-pale/75">
                    * Nombres no reales. Zodiac Noir jamás revelará datos personales y trabaja bajo total confidencialidad.
                  </p>
                </div>
              ) : null}

              <p className="mt-4 whitespace-pre-line text-center font-ui text-xs leading-snug text-gold-pale/80">
                {s.pdfNote?.trim() || READING_PDF_NOTE_DEFAULT}
              </p>

              {s.sampleImages.length > 0 && (
                <ul className="mt-4 grid grid-cols-4 gap-2.5" aria-label={`Imágenes de muestra de ${s.name}`}>
                  {s.sampleImages.slice(0, 4).map((src, i) => {
                    const extra = i === 3 ? s.sampleImages.length - 4 : 0;
                    return (
                      <li key={src + i}>
                        <button
                          type="button"
                          onClick={() => setViewer({ title: s.name, images: s.sampleImages.slice(i).concat(s.sampleImages.slice(0, i)), fadeLast: false })}
                          className="focus-ring relative block aspect-[3/4] w-full overflow-hidden rounded-xl border border-gold/30 bg-white"
                          aria-label={`Ampliar imagen ${i + 1} de ${s.name}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
                          {extra > 0 && (
                            <span className="absolute inset-0 flex items-center justify-center bg-[#1B2A4A]/80 font-ui text-base font-bold text-white">+{extra}</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="mt-5 space-y-3">
                {s.description.trim() && (
                  <Segment title="Descripción detallada">
                    <div className="space-y-3 px-4 pb-4 font-body text-base leading-relaxed text-gold-pale/85">
                      {s.description
                        .split(/\n\s*\n/)
                        .map((p) => p.trim())
                        .filter(Boolean)
                        .map((p, i) => (
                          <p key={i} className="whitespace-pre-line">
                            {p}
                          </p>
                        ))}
                    </div>
                  </Segment>
                )}
                {s.includes.length > 0 && (
                  <Segment title="Qué incluye">
                    <ul className="space-y-2.5 px-4 pb-4 font-body text-base leading-relaxed text-gold-pale/85">
                      {s.includes.map((item) => (
                        <li key={item} className="flex gap-2.5">
                          <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </Segment>
                )}
                {s.faq.length > 0 && (
                  <Segment title="Preguntas frecuentes">
                    <div className="space-y-2 px-3 pb-4">
                      {s.faq.map((item) => (
                        <Segment key={item.question} title={item.question} small>
                          <p className="px-4 pb-4 font-body text-base leading-relaxed text-gold-pale/85">{item.answer}</p>
                        </Segment>
                      ))}
                    </div>
                  </Segment>
                )}
              </div>

              <div className="mt-auto pt-6">
                <button
                  type="button"
                  onClick={() => choose(s.key)}
                  data-cta={`lectura-pedir:${s.key}`}
                  aria-pressed={active}
                  className={BTN_PRIMARY}
                >
                  {active ? "Elegida · completa tus datos ↓" : s.cta}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {viewer && <SampleViewer title={viewer.title} images={viewer.images} fadeLast={viewer.fadeLast} onClose={() => setViewer(null)} />}
      {pdfViewer && <PdfSampleViewer title={pdfViewer.title} url={pdfViewer.url} note={pdfViewer.note} onClose={() => setPdfViewer(null)} />}

      {/* Formulario del pedido */}
      <div id="pedido" ref={formRef} className="scroll-mt-28 pt-12">
        {paymentCancelled && (
          <div className="mb-6 rounded-xl border border-gold/30 bg-gold/10 px-5 py-4 font-ui text-sm text-gold-pale" role="status">
            El pago no se completó y no se te cobró nada. Si quieres, puedes intentarlo otra vez desde acá.
          </div>
        )}

        {!service ? (
          <div className="rounded-3xl border border-dashed border-gold/30 px-6 py-10 text-center">
            <p className="font-display text-xl text-gold-pale">Elige tu lectura para comenzar</p>
            <p className="mx-auto mt-2 max-w-md font-body text-lg text-gold-pale/80">
              Toca el botón de la lectura que te interesa y completa tus datos de nacimiento.
            </p>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-gold/30 bg-noir-surface/50 p-6 sm:p-10"
          >
            <header>
              <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Tu pedido</p>
              <h3 className="mt-1 font-display text-2xl text-gold-pale">{service.name}</h3>
              <p className="mt-2 font-body text-lg text-gold-pale/80">
                Con estos datos calculo y escribo tu lectura. Mientras más exactos, más precisa será.
              </p>
            </header>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="lec-name" className={labelClass}>
                  Nombre
                </label>
                <input
                  id="lec-name"
                  type="text"
                  required
                  autoComplete="name"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                  placeholder="Cómo quieres que te llame"
                />
              </div>
              <div>
                <label htmlFor="lec-email" className={labelClass}>
                  Correo electrónico
                </label>
                <input
                  id="lec-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                  placeholder="tu@email.com"
                />
                <p className="mt-1 font-ui text-xs text-gold-dim">Aquí recibirás tu lectura en PDF.</p>
              </div>
            </div>

            <fieldset className="space-y-5 rounded-2xl border border-gold/20 p-5">
              <legend className="px-2 font-ui text-xs uppercase tracking-wide text-gold">Datos de nacimiento</legend>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="lec-date" className={labelClass}>
                    Fecha de nacimiento
                  </label>
                  <input
                    id="lec-date"
                    type="date"
                    required
                    min="1900-01-01"
                    max={todayIso}
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="lec-place" className={labelClass}>
                    Lugar de nacimiento
                  </label>
                  <input
                    id="lec-place"
                    type="text"
                    required
                    maxLength={100}
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    className={inputClass}
                    placeholder="Ciudad y país, p. ej. Rosario, Argentina"
                  />
                </div>
              </div>

              <div>
                <span className={labelClass}>Hora de nacimiento</span>
                <div className="mt-1 grid gap-2 sm:grid-cols-3">
                  {BIRTH_TIME_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`cursor-pointer rounded-xl border px-4 py-3 transition ${
                        timeMode === opt.value ? "border-gold bg-gold/10" : "border-gold/30 hover:border-gold/60"
                      }`}
                    >
                      <input
                        type="radio"
                        name="lec-time-mode"
                        value={opt.value}
                        checked={timeMode === opt.value}
                        onChange={() => setTimeMode(opt.value)}
                        className="sr-only"
                      />
                      <span className="block font-ui text-sm font-medium text-gold-pale">{opt.label}</span>
                      <span className="mt-0.5 block font-ui text-xs leading-snug text-gold-dim">{opt.hint}</span>
                    </label>
                  ))}
                </div>
                {timeMode !== "unknown" && (
                  <div className="mt-3 max-w-[12rem]">
                    <label htmlFor="lec-time" className={labelClass}>
                      Hora (24 h)
                    </label>
                    <input
                      id="lec-time"
                      type="time"
                      required
                      value={birthTime}
                      onChange={(e) => setBirthTime(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                )}
                {timeMode === "unknown" && (
                  <p className="mt-3 font-ui text-xs leading-relaxed text-gold-dim">
                    Sin la hora no se puede calcular el Ascendente ni las casas. La lectura se centrará en planetas, signos y
                    aspectos, que siguen diciendo mucho de ti.
                  </p>
                )}
              </div>
            </fieldset>

            {service.formType === "solar" && (
              <fieldset className="space-y-5 rounded-2xl border border-gold/20 p-5">
                <legend className="px-2 font-ui text-xs uppercase tracking-wide text-gold">Tu revolución solar</legend>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="lec-year" className={labelClass}>
                      Año que quieres leer
                    </label>
                    <select
                      id="lec-year"
                      value={solarYear}
                      onChange={(e) => setSolarYear(Number(e.target.value))}
                      className={inputClass}
                    >
                      {[currentYear, currentYear + 1].map((y) => (
                        <option key={y} value={y} className="bg-day-surface text-day-ink">
                          Tu cumpleaños de {y}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lec-solar-place" className={labelClass}>
                      Dónde estarás ese día
                    </label>
                    <input
                      id="lec-solar-place"
                      type="text"
                      required
                      maxLength={100}
                      value={solarPlace}
                      onChange={(e) => setSolarPlace(e.target.value)}
                      className={inputClass}
                      placeholder="Ciudad y país"
                    />
                  </div>
                </div>
                <p className="font-ui text-xs leading-relaxed text-gold-dim">
                  La revolución solar se calcula para el lugar donde estés en tu cumpleaños, no donde naciste. Si aún no lo
                  sabes, indica donde vives.
                </p>
              </fieldset>
            )}

            {service.formType === "year" && (
              <fieldset className="space-y-5 rounded-2xl border border-gold/20 p-5">
                <legend className="px-2 font-ui text-xs uppercase tracking-wide text-gold">Año a analizar</legend>
                <div className="max-w-xs">
                  <label htmlFor="lec-year-only" className={labelClass}>
                    ¿Qué año quieres leer?
                  </label>
                  <select
                    id="lec-year-only"
                    value={solarYear}
                    onChange={(e) => setSolarYear(Number(e.target.value))}
                    className={inputClass}
                  >
                    {[currentYear, currentYear + 1].map((y) => (
                      <option key={y} value={y} className="bg-day-surface text-day-ink">
                        Año {y}
                      </option>
                    ))}
                  </select>
                </div>
              </fieldset>
            )}

            {service.formType === "synastry" && (
              <fieldset className="space-y-5 rounded-2xl border border-gold/20 p-5">
                <legend className="px-2 font-ui text-xs uppercase tracking-wide text-gold">Datos de la segunda persona</legend>
                <p className="font-ui text-xs leading-relaxed text-gold-dim">
                  Pide siempre su consentimiento antes de compartir sus datos de nacimiento.
                </p>
                <div>
                  <label htmlFor="lec-p-name" className={labelClass}>
                    Nombre
                  </label>
                  <input
                    id="lec-p-name"
                    type="text"
                    required
                    maxLength={80}
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    className={inputClass}
                    placeholder="Nombre de la otra persona"
                  />
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="lec-p-date" className={labelClass}>
                      Fecha de nacimiento
                    </label>
                    <input
                      id="lec-p-date"
                      type="date"
                      required
                      min="1900-01-01"
                      max={todayIso}
                      value={partnerDate}
                      onChange={(e) => setPartnerDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="lec-p-place" className={labelClass}>
                      Lugar de nacimiento
                    </label>
                    <input
                      id="lec-p-place"
                      type="text"
                      required
                      maxLength={100}
                      value={partnerPlace}
                      onChange={(e) => setPartnerPlace(e.target.value)}
                      className={inputClass}
                      placeholder="Ciudad y país"
                    />
                  </div>
                </div>
                <div>
                  <span className={labelClass}>Hora de nacimiento</span>
                  <div className="mt-1 grid gap-2 sm:grid-cols-3">
                    {BIRTH_TIME_OPTIONS.map((opt) => (
                      <label
                        key={opt.value}
                        className={`cursor-pointer rounded-xl border px-4 py-3 transition ${
                          partnerTimeMode === opt.value ? "border-gold bg-gold/10" : "border-gold/30 hover:border-gold/60"
                        }`}
                      >
                        <input
                          type="radio"
                          name="lec-p-time-mode"
                          value={opt.value}
                          checked={partnerTimeMode === opt.value}
                          onChange={() => setPartnerTimeMode(opt.value)}
                          className="sr-only"
                        />
                        <span className="block font-ui text-sm font-medium text-gold-pale">{opt.label}</span>
                        <span className="mt-0.5 block font-ui text-xs leading-snug text-gold-dim">{opt.hint}</span>
                      </label>
                    ))}
                  </div>
                  {partnerTimeMode !== "unknown" && (
                    <div className="mt-3 max-w-[12rem]">
                      <label htmlFor="lec-p-time" className={labelClass}>
                        Hora (24 h)
                      </label>
                      <input
                        id="lec-p-time"
                        type="time"
                        required
                        value={partnerTime}
                        onChange={(e) => setPartnerTime(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  )}
                </div>
              </fieldset>
            )}

            <div>
              <label htmlFor="lec-about" className="mb-1 block font-display text-xl text-gold-pale">
                Lo que me trae a esta lectura es…
              </label>
              <p className="mb-3 font-ui text-sm leading-relaxed text-gold-pale/80">
                Siéntete libre de contarme qué te acerca a esta lectura. Mientras más sincera sea tu consulta, más a medida será tu lectura. Lo
                que escribas aquí es confidencial: lo uso únicamente para preparar tu lectura y nunca se publica. Para prepararla puedo apoyarme en herramientas de
                inteligencia artificial, y cada lectura la reviso yo antes de enviártela.
              </p>
              <textarea
                id="lec-about"
                rows={6}
                maxLength={ABOUT_MAX}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                className={inputClass}
                placeholder={
                  "Por ejemplo: “Estoy en un momento de cambios y quisiera entender hacia dónde ir…”, “Hace tiempo me pregunto por…”, “Me gustaría comprender por qué me repito en…”. Escribe con tus palabras, no hay una forma correcta."
                }
              />
              <p className="mt-1 text-right font-ui text-xs text-gold-dim">
                {about.length}/{ABOUT_MAX}
              </p>
            </div>

            <fieldset>
              <legend className="mb-1 font-display text-xl text-gold-pale">Temas que me interesa conocer</legend>
              <p className="mb-3 font-ui text-sm leading-relaxed text-gold-pale/80">
                Tu lectura recorre toda tu carta, así que no hace falta marcar todo. Estos temas me sirven para enfocarla en lo que hoy se está
                moviendo en ti. Puedes marcar uno, dos o hasta tres; no es necesario llegar a tres. Elige solo los que coincidan con lo que me
                contaste arriba. Si no marcas ninguno, los elijo yo a partir de tu texto.
              </p>
              <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                {READING_FOCUS_OPTIONS.map((o) => {
                  const checked = topics.includes(o.value);
                  const blocked = !checked && topics.length >= READING_FOCUS_MAX;
                  return (
                    <label
                      key={o.value}
                      className={`flex items-start gap-3 font-ui text-sm leading-snug text-gold-pale/90 ${
                        blocked ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={blocked}
                        onChange={(e) =>
                          setTopics((current) =>
                            e.target.checked ? [...current, o.value].slice(0, READING_FOCUS_MAX) : current.filter((v) => v !== o.value)
                          )
                        }
                        className="focus-ring mt-0.5 h-4 w-4 shrink-0 accent-[#C9A24B]"
                      />
                      <span>{o.label}</span>
                    </label>
                  );
                })}
              </div>
              <p className="mt-3 font-ui text-xs text-gold-dim" aria-live="polite">
                {topics.length === 0
                  ? `Puedes marcar hasta ${READING_FOCUS_MAX} temas (opcional).`
                  : `Elegiste ${topics.length} (máximo ${READING_FOCUS_MAX}).`}
              </p>
              {topics.length > 0 && about.trim().length < 15 && (
                <p className="mt-2 font-ui text-xs text-gold-pale/80">
                  Cuéntame un poco más arriba para enfocar bien tu lectura. Puedes continuar igual si prefieres no escribir nada.
                </p>
              )}
            </fieldset>

            {/* Trampa para bots: oculto para las personas */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>
                No completar este campo
                <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </label>
            </div>

            <label className="flex cursor-pointer items-start gap-3 font-ui text-sm leading-relaxed text-gold-pale/85">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="focus-ring mt-1 h-4 w-4 shrink-0 accent-[#C9A24B]"
              />
              <span>
                Acepto los{" "}
                <Link href="/terminos" target="_blank" className="text-gold underline hover:text-gold-bright">
                  términos y condiciones
                </Link>{" "}
                y que usen mis datos de nacimiento para elaborar mi lectura (más en la{" "}
                <Link href="/privacidad" target="_blank" className="text-gold underline hover:text-gold-bright">
                  política de privacidad
                </Link>
                ).
              </span>
            </label>

            {terms && (
              <div className="space-y-3">
                <label className="flex cursor-pointer items-start gap-3 font-ui text-sm leading-relaxed text-gold-pale/85">
                  <input
                    type="checkbox"
                    required
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="focus-ring mt-1 h-4 w-4 shrink-0 accent-[#C9A24B]"
                  />
                  <span>
                    Leí y acepto las{" "}
                    <Link href="/lecturas/condiciones" target="_blank" className="text-gold underline hover:text-gold-bright">
                      condiciones del servicio de lecturas
                    </Link>{" "}
                    (entrega, plazos y reembolsos; versión {terms.version}, actualizada el {terms.updatedLabel}). Declaro mi conformidad:
                    es un compromiso de ambas partes.
                  </span>
                </label>
                {acceptTerms && (
                  <div>
                    <label htmlFor="reading-signed-name" className={labelClass}>
                      Escribe tu nombre completo como firma de conformidad
                    </label>
                    <input
                      id="reading-signed-name"
                      type="text"
                      required
                      autoComplete="name"
                      maxLength={120}
                      value={signedName}
                      onChange={(e) => setSignedName(e.target.value)}
                      placeholder="Nombre y apellido"
                      className={inputClass}
                    />
                    <p className="mt-1 font-ui text-xs text-gold-dim">
                      Tu nombre escrito tiene valor de firma electrónica y quedará registrado en la constancia de entrega.
                    </p>
                  </div>
                )}
              </div>
            )}

            {qrLink && <PaymentQr url={qrLink} orderId={qrOrderId} testMode={testMode} />}

            {error && (
              <p role="alert" className="rounded-xl border border-wine-bright/40 bg-wine/10 px-4 py-3 font-ui text-sm text-wine-bright">
                {error}
              </p>
            )}

            <div className="space-y-3">
              {!testMode && (
                <DiscountCodeInput
                  kind="reading"
                  refId={service.key}
                  listUsd={service.priceUsd}
                  basePct={discountApplies ? discountPct : 0}
                  email={email}
                  value={code}
                  onChange={setCode}
                />
              )}
              <button
                type="submit"
                disabled={loading}
                onClick={() => {
                  providerRef.current = "mercadopago";
                }}
                data-cta={`lectura-pagar:${service.key}`}
                className={`${MERCADOPAGO_BUTTON_CLASS} py-4`}
              >
                <BrandLabel brand="mercadopago">
                  {loading && loadingProvider === "mercadopago"
                    ? "Preparando tu pago…"
                    : `Pagar con Mercado Pago · ${formatUsd(payUsd(service))}`}
                </BrandLabel>
              </button>
              <button
                type="submit"
                disabled={loading}
                onClick={() => {
                  providerRef.current = "mercadopago-qr";
                }}
                data-cta={`lectura-pagar:${service.key}`}
                className="focus-ring w-full min-h-[3rem] rounded-xl border border-gold/50 px-4 py-2.5 text-center font-ui text-sm text-gold-pale transition hover:bg-gold/10 disabled:opacity-50"
              >
                {loading && loadingProvider === "mercadopago-qr"
                  ? "Generando tu código…"
                  : "¿Estás en la computadora? Paga con tu celular (código QR)"}
              </button>
              {paypal !== "hidden" && (
                <div>
                  <button
                    type="submit"
                    disabled={loading}
                    onClick={() => {
                      providerRef.current = "paypal";
                    }}
                    data-cta={`lectura-pagar:${service.key}`}
                    className={`${PAYPAL_BUTTON_CLASS} py-4`}
                  >
                    <BrandLabel brand="paypal">
                      {loading && loadingProvider === "paypal"
                        ? "Redirigiendo a PayPal…"
                        : `Pagar con PayPal · ${formatUsd(payUsd(service))}`}
                    </BrandLabel>
                  </button>
                  {paypal === "preview" && <PreviewTag />}
                </div>
              )}
              <p className="text-center font-ui text-xs leading-relaxed text-gold-dim">
                {payArs(service) ? (
                  <>
                    Con Mercado Pago se cobra en pesos al dólar blue del día: pagarás aproximadamente{" "}
                    <strong className="text-gold-pale">{formatArs(payArs(service)!)}</strong>
                    {rateLabel ? ` (${rateLabel})` : ""}. El monto final se fija al continuar.
                  </>
                ) : (
                  <>Con Mercado Pago se cobra en pesos argentinos; verás el monto exacto antes de pagar.</>
                )}
                {paypal !== "hidden" ? " Con PayPal se cobra directamente en dólares." : ""} Recibirás tu lectura en PDF
                por correo en un plazo de {READING_DELIVERY_WINDOW} desde la confirmación del pago.
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/** Segmento desplegable: al tocar el «+» se ve su contenido. */
function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function Segment({ title, children, small = false }: { title: string; children: React.ReactNode; small?: boolean }) {
  return (
    <details className="group rounded-xl border border-gold/20 bg-noir-bg/30">
      <summary
        className={`focus-ring flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 text-gold-pale [&::-webkit-details-marker]:hidden ${
          small ? "font-body text-base" : "font-ui text-xs uppercase tracking-wide"
        }`}
      >
        <span>{title}</span>
        <span aria-hidden="true" className="text-xl leading-none text-gold transition group-open:rotate-45">
          +
        </span>
      </summary>
      {children}
    </details>
  );
}
