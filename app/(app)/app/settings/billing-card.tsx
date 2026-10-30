import { Callout } from "@/components/dashboard/callout";
import { btnGhost, btnPrimary, card } from "@/components/dashboard/ui";
import { dateTime } from "@/lib/format";
import type { AppCopy } from "@/lib/i18n/app";
import { cn } from "@/lib/utils";
import { openPortal, startCheckout } from "./billing-actions";

export type BillingState = {
  plan: "free" | "individual" | "team";
  billing_interval: "month" | "year" | null;
  seats: number | null;
  subscription_status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  payment_failed_at: string | null;
};

// Server component: buttons are plain forms bound to server actions, which
// redirect to Stripe Checkout or the Customer Portal.
export function BillingCard({
  t, lang, b, testMode, preselect, result,
}: {
  t: AppCopy; lang: "en" | "fr"; b: BillingState; testMode: boolean;
  preselect: "individual_monthly" | "individual_annual" | null; result: "success" | "canceled" | null;
}) {
  const paid = b.plan !== "free" && b.subscription_status !== "canceled";
  const planName = b.plan === "team" ? t.planTeam : b.plan === "individual" ? t.planIndividual : t.planFree;
  const interval = b.billing_interval === "year" ? t.billedAnnually : b.billing_interval === "month" ? t.billedMonthly : null;
  const until = b.current_period_end ? dateTime(b.current_period_end, lang) : null;

  return (
    <section id="billing" className={`${card} scroll-mt-4 p-6`}>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-[15px] font-semibold text-ink">{t.billingCardTitle}</h2>
        {testMode && (
          <span className="rounded-full border border-brand-yellow bg-surface-300 px-2.5 py-1 text-xs font-medium text-ink">{t.billingTestMode}</span>
        )}
      </div>
      <p className="m-0 mb-4 text-[13px] text-ink-muted">
        <span className="font-semibold text-ink">{planName}</span>
        {interval && <> · {interval}</>}
        {b.seats != null && <> · {t.billingSeats.replace("{n}", String(b.seats))}</>}
        {paid && until && <> · {(b.cancel_at_period_end ? t.billingEndsOn : t.billingRenewsOn).replace("{date}", until)}</>}
      </p>

      {result === "success" && <p className="m-0 mb-4 text-[13px] font-semibold text-ink">{t.billingSuccess}</p>}
      {result === "canceled" && <p className="m-0 mb-4 text-[13px] text-ink-muted">{t.billingCanceled}</p>}
      {b.payment_failed_at && paid && (
        <div className="mb-4"><Callout lead={t.paymentFailedLead} body={t.paymentFailedBody} /></div>
      )}

      {paid ? (
        <form action={openPortal}>
          <button className={btnGhost}>{t.manageBilling}</button>
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[13px] text-ink-muted">{t.billingFreeSub}</p>
          <div className="flex flex-wrap gap-3">
            {(["individual_annual", "individual_monthly"] as const).map((key) => (
              <form key={key} action={startCheckout.bind(null, key)}>
                <button className={cn(preselect === key || (!preselect && key === "individual_annual") ? btnPrimary : btnGhost)}>
                  {key === "individual_annual" ? t.subscribeAnnual : t.subscribeMonthly}
                </button>
              </form>
            ))}
          </div>
          <p className="m-0 text-xs text-ink-faint">{t.billingStripeNote}</p>
        </div>
      )}
    </section>
  );
}
