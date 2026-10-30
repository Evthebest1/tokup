// Creates (or reuses) Tokup's Stripe objects. Idempotent; refuses live keys.
//   node scripts/stripe-setup.mjs
// Products/prices are found by lookup key, the portal configuration by
// metadata, the webhook endpoint by URL. A newly created webhook's signing
// secret is written to .env.local as STRIPE_WEBHOOK_SECRET and never printed.
import fs from "node:fs";
import Stripe from "stripe";

const ENV = ".env.local";
for (const l of fs.readFileSync(ENV, "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].replace(/^"|"$/g, "");
}
const key = process.env.STRIPE_SECRET_KEY;
if (!key?.startsWith("sk_test_")) throw new Error("STRIPE_SECRET_KEY must be a test key (sk_test_…)");
const stripe = new Stripe(key);

const SITE = "https://tokup.dev";
const EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.payment_failed",
  "invoice.paid",
];

async function product(name, slug) {
  const found = await stripe.products.search({ query: `metadata['tokup']:'${slug}'` });
  return found.data[0] ?? stripe.products.create({ name, metadata: { tokup: slug } });
}

async function price(lookup_key, product, unit_amount, interval) {
  const found = await stripe.prices.list({ lookup_keys: [lookup_key] });
  if (found.data[0]) return found.data[0];
  return stripe.prices.create({
    lookup_key, product: product.id, currency: "usd", unit_amount,
    recurring: { interval }, tax_behavior: "exclusive", // ready for Stripe Tax; off until enabled
  });
}

const individual = await product("Tokup Individual", "individual");
const team = await product("Tokup Team", "team");
const monthly = await price("individual_monthly", individual, 1500, "month");
const annual = await price("individual_annual", individual, 14400, "year");
const seat = await price("team_annual_seat", team, 16800, "year"); // $14/seat/mo, billed yearly
console.log("prices:", [monthly, annual, seat].map((p) => `${p.lookup_key}=${p.unit_amount / 100}/${p.recurring.interval}`).join(", "));

// Customer Portal: card, invoices, cancel at period end, Individual monthly <-> annual.
const portalSettings = {
  business_profile: { headline: "Tokup billing", privacy_policy_url: `${SITE}/privacy`, terms_of_service_url: `${SITE}/terms` },
  default_return_url: `${SITE}/app/settings`,
  features: {
    payment_method_update: { enabled: true },
    invoice_history: { enabled: true },
    customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id"] },
    subscription_cancel: { enabled: true, mode: "at_period_end", proration_behavior: "none" },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price"],
      proration_behavior: "create_prorations",
      products: [{ product: individual.id, prices: [monthly.id, annual.id] }],
    },
  },
  metadata: { tokup: "portal" },
};
const configs = await stripe.billingPortal.configurations.list({ limit: 100 });
const existing = configs.data.find((c) => c.metadata?.tokup === "portal");
const portal = existing
  ? await stripe.billingPortal.configurations.update(existing.id, portalSettings)
  : await stripe.billingPortal.configurations.create(portalSettings);
console.log("portal configuration:", existing ? "updated" : "created");

// Webhook endpoint. Its secret is only readable at creation, so an endpoint
// without a matching local secret is replaced.
const url = `${SITE}/api/stripe/webhook`;
const endpoints = await stripe.webhookEndpoints.list({ limit: 100 });
const hook = endpoints.data.find((e) => e.url === url);
if (hook && process.env.STRIPE_WEBHOOK_SECRET) {
  await stripe.webhookEndpoints.update(hook.id, { enabled_events: EVENTS });
  console.log("webhook endpoint: kept (events updated)");
} else {
  if (hook) await stripe.webhookEndpoints.del(hook.id);
  const created = await stripe.webhookEndpoints.create({ url, enabled_events: EVENTS, description: "Tokup billing sync" });
  const env = fs.readFileSync(ENV, "utf8").replace(/^STRIPE_WEBHOOK_SECRET=.*\r?\n?/m, "");
  fs.writeFileSync(ENV, `${env.replace(/\s*$/, "")}\nSTRIPE_WEBHOOK_SECRET=${created.secret}\n`);
  console.log("webhook endpoint: created; signing secret written to .env.local");
}
console.log("portal configuration id:", portal.id);
