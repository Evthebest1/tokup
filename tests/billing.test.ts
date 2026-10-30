import Stripe from "stripe";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { billingFromSubscription, entitled, type SubscriptionLike } from "@/lib/billing";

// ── Pure mapping and entitlement ────────────────────────────────────────────
const sub = (p: Partial<SubscriptionLike> & { key?: string; interval?: string; quantity?: number } = {}): SubscriptionLike => ({
  id: "sub_1",
  status: "active",
  cancel_at_period_end: false,
  cancel_at: null,
  items: {
    data: [{
      quantity: p.quantity ?? 1,
      current_period_end: 1_800_000_000,
      price: { lookup_key: p.key ?? "individual_monthly", recurring: { interval: p.interval ?? "month" } },
    }],
  },
  ...p,
});

describe("billingFromSubscription", () => {
  test("Individual monthly and annual", () => {
    expect(billingFromSubscription(sub())).toMatchObject({
      plan: "individual", billing_interval: "month", seats: null, subscription_status: "active",
      current_period_end: new Date(1_800_000_000_000).toISOString(), cancel_at_period_end: false, stripe_subscription_id: "sub_1",
    });
    expect(billingFromSubscription(sub({ key: "individual_annual", interval: "year" })).billing_interval).toBe("year");
  });
  test("Team carries its seat count", () => {
    expect(billingFromSubscription(sub({ key: "team_annual_seat", interval: "year", quantity: 3 }))).toMatchObject({ plan: "team", seats: 3 });
  });
  test("a scheduled cancellation is flagged either way Stripe expresses it", () => {
    expect(billingFromSubscription(sub({ cancel_at_period_end: true })).cancel_at_period_end).toBe(true);
    expect(billingFromSubscription(sub({ cancel_at: 1_800_000_000 })).cancel_at_period_end).toBe(true);
  });
  test("an ended subscription returns the workspace to free", () => {
    expect(billingFromSubscription(sub({ status: "canceled" }))).toMatchObject({ plan: "free", stripe_subscription_id: null, subscription_status: "canceled" });
    // nothing stale left from the ended plan (it would read "Free · billed annually · 3 seats")
    expect(billingFromSubscription(sub({ status: "canceled", key: "team_annual_seat", interval: "year", quantity: 3 }))).toMatchObject({
      plan: "free", seats: null, billing_interval: null, current_period_end: null, cancel_at_period_end: false,
    });
  });
});

describe("entitled(model_routing)", () => {
  test("paid plans in good standing, and during payment retries", () => {
    expect(entitled({ plan: "individual", subscription_status: "active" }, "model_routing")).toBe(true);
    expect(entitled({ plan: "team", subscription_status: "active" }, "model_routing")).toBe(true);
    expect(entitled({ plan: "individual", subscription_status: "past_due" }, "model_routing")).toBe(true);
  });
  test("not on free, not once ended, not when unknown", () => {
    expect(entitled({ plan: "free", subscription_status: null }, "model_routing")).toBe(false);
    expect(entitled({ plan: "individual", subscription_status: "canceled" }, "model_routing")).toBe(false);
    expect(entitled({ plan: "individual", subscription_status: "unpaid" }, "model_routing")).toBe(false);
    expect(entitled(null, "model_routing")).toBe(false);
  });
});

// ── Webhook route: signature, idempotency, sync ─────────────────────────────
const SECRET = "whsec_test_secret";
const real = new Stripe("sk_test_dummy");
const ops: { table: string; op: string; values?: unknown; filters: [string, unknown][] }[] = [];
const processed = new Set<string>();

// Minimal chainable stand-in for the Supabase client: records writes, answers
// the stripe_events lookup from `processed`.
function fakeDb() {
  return {
    from(table: string) {
      const rec = { table, op: "select", values: undefined as unknown, filters: [] as [string, unknown][] };
      const b = {
        select: () => b,
        update: (values: unknown) => ((rec.op = "update"), (rec.values = values), b),
        insert: (values: { id: string }) => {
          ops.push({ table, op: "insert", values, filters: [] });
          if (table === "stripe_events") processed.add(values.id);
          return Promise.resolve({ error: null });
        },
        eq: (k: string, v: unknown) => (rec.filters.push([k, v]), b),
        is: (k: string, v: unknown) => (rec.filters.push([k, v]), b),
        maybeSingle: () => Promise.resolve({ data: table === "stripe_events" && processed.has(String(rec.filters[0]?.[1])) ? { id: rec.filters[0][1] } : null }),
        then: (resolve: (v: unknown) => void) => {
          if (rec.op === "update") ops.push({ ...rec });
          resolve({ data: [], error: null });
        },
      };
      return b;
    },
  };
}

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({ serviceClient: () => fakeDb() }));
vi.mock("@/lib/alerts", () => ({ adminEmails: async () => [] }));
vi.mock("@/lib/stripe", () => ({
  stripe: () => ({
    webhooks: real.webhooks,
    subscriptions: {
      retrieve: async (id: string) => ({ ...sub({ id }), customer: "cus_1", metadata: { workspace_id: "ws-1" } }),
    },
  }),
}));

const { POST } = await import("@/app/api/stripe/webhook/route");

const signedRequest = (event: object, secret = SECRET) => {
  const payload = JSON.stringify(event);
  const header = real.webhooks.generateTestHeaderString({ payload, secret });
  return new Request("https://tokup.dev/api/stripe/webhook", {
    method: "POST",
    headers: { "stripe-signature": header, "content-type": "application/json" },
    body: payload,
  }) as never;
};
const subUpdated = { id: "evt_1", object: "event", type: "customer.subscription.updated", data: { object: { id: "sub_1" } } };

describe("Stripe webhook route", () => {
  beforeEach(() => {
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    ops.length = 0;
    processed.clear();
  });

  test("rejects requests without a signature, or signed with another secret", async () => {
    const unsigned = new Request("https://tokup.dev/api/stripe/webhook", { method: "POST", body: JSON.stringify(subUpdated) }) as never;
    expect((await POST(unsigned)).status).toBe(400);
    expect((await POST(signedRequest(subUpdated, "whsec_forged"))).status).toBe(400);
    expect(ops).toEqual([]);
  });

  test("syncs the subscription onto its workspace and records the event", async () => {
    const res = await POST(signedRequest(subUpdated));
    expect(res.status).toBe(200);
    const update = ops.find((o) => o.table === "workspaces" && o.op === "update");
    expect(update?.values).toMatchObject({ plan: "individual", subscription_status: "active", stripe_customer_id: "cus_1" });
    expect(update?.filters).toEqual([["id", "ws-1"]]);
    expect(processed.has("evt_1")).toBe(true);
  });

  test("a redelivered event is skipped", async () => {
    await POST(signedRequest(subUpdated));
    ops.length = 0;
    const again = await POST(signedRequest(subUpdated));
    expect(await again.json()).toMatchObject({ duplicate: true });
    expect(ops).toEqual([]);
  });

  test("a subscription created outside Checkout (dashboard/API) syncs too", async () => {
    const res = await POST(signedRequest({ ...subUpdated, id: "evt_3", type: "customer.subscription.created" }));
    expect(res.status).toBe(200);
    expect(ops.find((o) => o.table === "workspaces" && o.op === "update")?.values).toMatchObject({ plan: "individual" });
  });

  test("events it doesn't handle are acknowledged and ignored", async () => {
    const res = await POST(signedRequest({ id: "evt_2", object: "event", type: "customer.created", data: { object: {} } }));
    expect(res.status).toBe(200);
    expect(ops).toEqual([]);
  });
});
