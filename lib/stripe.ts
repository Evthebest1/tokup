import "server-only";
import Stripe from "stripe";

// Server-only Stripe client. Test mode until launch: the key is sk_test_….
let client: Stripe | null = null;
export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return (client ??= new Stripe(key));
}

export const isTestMode = () => process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") ?? false;

// Prices are looked up by key (set by scripts/stripe-setup.mjs), never hardcoded by id.
export const PRICE_KEYS = ["individual_monthly", "individual_annual", "team_annual_seat"] as const;
export type PriceKey = (typeof PRICE_KEYS)[number];

const priceIds = new Map<PriceKey, string>();
export async function priceId(key: PriceKey) {
  const hit = priceIds.get(key);
  if (hit) return hit;
  const { data } = await stripe().prices.list({ lookup_keys: [key], active: true });
  if (!data[0]) throw new Error(`Stripe price ${key} not found (run scripts/stripe-setup.mjs)`);
  priceIds.set(key, data[0].id);
  return data[0].id;
}

// The portal configuration created by scripts/stripe-setup.mjs (found by metadata).
let portalConfig: string | null = null;
export async function portalConfigurationId() {
  if (portalConfig) return portalConfig;
  const { data } = await stripe().billingPortal.configurations.list({ limit: 100 });
  const c = data.find((x) => x.metadata?.tokup === "portal");
  if (!c) throw new Error("Stripe portal configuration not found (run scripts/stripe-setup.mjs)");
  return (portalConfig = c.id);
}
