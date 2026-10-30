"use server";

import { redirect } from "next/navigation";
import { portalConfigurationId, priceId, stripe, type PriceKey } from "@/lib/stripe";
import { serviceClient } from "@/lib/supabase/service";
import { currentWorkspace } from "@/lib/workspace";

const SETTINGS = "/app/settings";

// Only Individual is purchasable in the app. Team is built and tested but
// stays off until member invites exist (decision 2026-10-30).
const PURCHASABLE: PriceKey[] = ["individual_monthly", "individual_annual"];

async function origin() {
  const { headers } = await import("next/headers");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

// One Stripe Customer per workspace, created on first checkout. Written with
// the service role: billing columns aren't writable by members.
async function customerFor(ws: { id: string; name: string; stripe_customer_id: string | null }, email: string | undefined) {
  if (ws.stripe_customer_id) return ws.stripe_customer_id;
  const c = await stripe().customers.create({ email, name: ws.name, metadata: { workspace_id: ws.id } });
  await serviceClient().from("workspaces").update({ stripe_customer_id: c.id }).eq("id", ws.id);
  return c.id;
}

export async function startCheckout(key: PriceKey) {
  if (!PURCHASABLE.includes(key)) throw new Error("not purchasable");
  const { user, workspace } = await currentWorkspace();
  const { data: ws } = await serviceClient()
    .from("workspaces")
    .select("id, name, plan, subscription_status, stripe_customer_id")
    .eq("id", workspace.id)
    .single();
  if (!ws) throw new Error("workspace not found");
  // Already subscribed: changes go through the portal, never a second subscription.
  if (ws.plan !== "free" && ws.subscription_status !== "canceled") return openPortal();

  const base = await origin();
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer: await customerFor(ws, user.email),
    client_reference_id: ws.id,
    line_items: [{ price: await priceId(key), quantity: 1 }],
    subscription_data: { metadata: { workspace_id: ws.id } },
    // Stripe Tax: infrastructure ready, off until the VAT status is confirmed.
    automatic_tax: { enabled: process.env.STRIPE_TAX_ENABLED === "1" },
    success_url: `${base}${SETTINGS}?billing=success`,
    cancel_url: `${base}${SETTINGS}?billing=canceled`,
  });
  redirect(session.url!);
}

export async function openPortal() {
  const { workspace } = await currentWorkspace();
  const { data: ws } = await serviceClient().from("workspaces").select("stripe_customer_id").eq("id", workspace.id).single();
  if (!ws?.stripe_customer_id) redirect(SETTINGS);
  const session = await stripe().billingPortal.sessions.create({
    customer: ws.stripe_customer_id,
    configuration: await portalConfigurationId(),
    return_url: `${await origin()}${SETTINGS}`,
  });
  redirect(session.url);
}
