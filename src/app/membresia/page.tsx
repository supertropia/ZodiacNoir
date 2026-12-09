import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasActiveMembership } from "@/lib/membership";
import { buildCheckoutUrl } from "@/lib/lemonsqueezy";
import { formatPlanPrice } from "@/lib/plan-price";
import { getUsdArsQuote, usdToArs } from "@/lib/exchange-rate";
import { getPaypalVisibility } from "@/lib/paypal-access";
import { MembershipCheckoutButton } from "@/components/membership/MembershipCheckoutButton";
import { pageMetadata } from "@/lib/page-seo";
import { getReadingsEnabled } from "@/lib/site-settings";
import { isPageLive } from "@/lib/page-visibility";

export async function generateMetadata() {
  return pageMetadata("membresia", {
    title: "Membresía",
    description: "Súmate a Zodiac Noir Plus: artículos exclusivos y el calendario completo de efemérides.",
    alternates: { canonical: "/membresia" },
  });
}

export const dynamic = "force-dynamic";

/** Si un beneficio promete algo que todavía no está abierto (comunidad o lecturas), se marca como «Próximamente». */
function honestBenefit(text: string, open: { community: boolean; readings: boolean }): string {
  const t = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/\bproximamente\b/.test(t)) return text;
  if (!open.community && /comunidad/.test(t)) return `${text} · Próximamente`;
  if (!open.readings && /lectura/.test(t)) return `${text} · Próximamente`;
  return text;
}

export default async function MembresiaPage() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email ?? null;
  const isMember = await hasActiveMembership(email);
  const plans = await prisma.membershipPlan.findMany({ orderBy: { createdAt: "asc" } });
  const paypal = await getPaypalVisibility();
  const quote = await getUsdArsQuote().catch(() => null);
  const open = { community: await isPageLive("comunidad"), readings: await getReadingsEnabled() };

  return (
    <div className="mx-auto max-w-5xl px-5 py-16">
      <p className="font-ui text-xs uppercase tracking-widest2 text-gold-dim">Membresía</p>
      <h1 className="mt-2 font-display text-4xl text-gold-pale">Zodiac Noir Plus</h1>
      <p className="mt-4 max-w-2xl font-body text-lg text-gold-pale/85">
        Lectura completa de los artículos premium y el calendario completo de efemérides hasta diciembre de 2027.
        Puedes cancelar cuando quieras.
      </p>

      {isMember && (
        <div className="mt-6 rounded-xl border border-gold/30 bg-gold/10 px-5 py-4 font-ui text-sm text-gold">
          Ya eres miembro de Zodiac Noir Plus. Gracias por tu apoyo
        </div>
      )}

      {plans.length === 0 && (
        <div className="mt-10 rounded-xl border border-gold/20 bg-noir-surface/50 p-6 font-ui text-sm text-gold-dim">
          Todavía no cargaste ningún plan. Creá tu primer plan desde <code>/admin/planes</code>.
        </div>
      )}

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {plans.map((plan) => {
          const lemonUrl = buildCheckoutUrl(plan.lemonVariantId, {
            email: email ?? undefined,
            redirectPath: "/membresia?bienvenido=1",
          });
          const benefits = plan.benefits.split("|").filter(Boolean).map((b: string) => honestBenefit(b, open));
          const lemonLinkClass =
            "focus-ring inline-block w-full rounded-full border border-gold/40 px-6 py-3 text-center font-ui text-sm font-medium uppercase tracking-wide text-gold transition hover:bg-gold/10";

          return (
            <div
              key={plan.id}
              className={`rounded-2xl border p-7 ${
                plan.featured ? "border-gold bg-gold/5" : "border-gold/20 bg-noir-surface/50"
              }`}
            >
              {plan.featured && (
                <p className="mb-2 font-ui text-xs uppercase tracking-wide text-gold">Recomendado</p>
              )}
              <h2 className="font-display text-2xl text-gold-pale">{plan.name}</h2>
              <p className="mt-1 font-ui text-2xl text-gold">{formatPlanPrice(plan)}</p>
              <p className="mt-3 font-body text-base text-gold-pale/80">{plan.description}</p>
              <ul className="mt-5 space-y-2 font-ui text-sm text-gold-pale/85">
                {benefits.map((b) => (
                  <li key={b} className="flex gap-2">
                    <svg
                      className="mr-1 inline-block h-[1.05em] w-[1.05em] shrink-0 align-[-0.15em] text-emerald-600"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.7-9.3a1 1 0 00-1.4-1.4L9 10.6 7.7 9.3a1 1 0 10-1.4 1.4l2 2a1 1 0 001.4 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>{" "}
                    {b}
                  </li>
                ))}
              </ul>

              <div className="mt-6 space-y-3">
                {plan.priceUsd || plan.priceArs ? (
                  <MembershipCheckoutButton
                    planId={plan.id}
                    isLoggedIn={Boolean(email)}
                    paypal={paypal}
                    arsEstimate={plan.priceUsd && quote ? usdToArs(plan.priceUsd, quote.rate) : null}
                    canPayWithMercadoPago={Boolean(plan.priceArs || quote)}
                  />
                ) : null}

                {lemonUrl ? (
                  <a href={lemonUrl} className={lemonLinkClass}>
                    Pagar con Lemon Squeezy
                  </a>
                ) : null}

                {!plan.priceArs && !plan.priceUsd && !lemonUrl ? (
                  <p className="font-ui text-xs text-gold-dim">
                    Este plan todavía no tiene un medio de pago configurado.
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
