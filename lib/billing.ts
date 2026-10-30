// Billing state: Stripe is the source of truth, mirrored onto the workspace row
// by webhooks. Feature gates read the row only, never Stripe. Pure: no I/O.

export type Plan = "free" | "individual" | "team";
export type Feature = "model_routing";

export type BillingRow = {
  plan: Plan;
  subscription_status: string | null;
  payment_failed_at?: string | null;
};

// Statuses that keep paid access. past_due stays on while Stripe's Smart
// Retries run (banner, no immediate block); canceled/unpaid end it.
const PAID_STATUSES = new Set(["active", "trialing", "past_due"]);

export function entitled(w: BillingRow | null | undefined, feature: Feature): boolean {
  if (!w) return false;
  switch (feature) {
    case "model_routing":
      return (w.plan === "individual" || w.plan === "team") && PAID_STATUSES.has(w.subscription_status ?? "");
  }
}

// The fields of a Stripe Subscription this app uses (kept narrow so tests
// don't need the full Stripe type).
export type SubscriptionLike = {
  id: string;
  status: string;
  cancel_at_period_end: boolean;
  cancel_at: number | null;
  items: { data: { quantity?: number | null; current_period_end: number; price: { lookup_key: string | null; recurring: { interval: string } | null } }[] };
};

// Maps a Stripe Subscription onto the workspace's billing columns. Used for
// every subscription event, so all transitions go through one place.
export function billingFromSubscription(sub: SubscriptionLike) {
  const item = sub.items.data[0];
  const key = item?.price.lookup_key ?? "";
  const plan: Plan = key.startsWith("individual_") ? "individual" : key.startsWith("team_") ? "team" : "free";
  const ended = sub.status === "canceled" || sub.status === "incomplete_expired";
  // An ended subscription leaves nothing behind but its status: the
  // workspace is simply free again.
  if (ended) {
    return {
      plan: "free" as const, billing_interval: null, seats: null, subscription_status: sub.status,
      current_period_end: null, cancel_at_period_end: false, stripe_subscription_id: null,
    };
  }
  return {
    plan,
    billing_interval: (item?.price.recurring?.interval === "year" ? "year" : item ? "month" : null) as "month" | "year" | null,
    seats: plan === "team" ? (item?.quantity ?? null) : null,
    subscription_status: sub.status,
    current_period_end: item ? new Date(item.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end || sub.cancel_at != null,
    stripe_subscription_id: sub.id,
  };
}
