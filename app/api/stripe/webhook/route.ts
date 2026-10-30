// Stripe webhook: keeps each workspace's billing columns in sync with Stripe.
// Every request's signature is verified on the raw body; unsigned or forged
// payloads are rejected. Events are idempotent: an event id already processed
// is skipped, and each handler is safe to re-run. Payloads are never logged.
import { NextResponse, type NextRequest } from "next/server";
import { Resend } from "resend";
import type Stripe from "stripe";
import { adminEmails } from "@/lib/alerts";
import { billingFromSubscription } from "@/lib/billing";
import { stripe } from "@/lib/stripe";
import { serviceClient } from "@/lib/supabase/service";

const HANDLED = new Set([
  "checkout.session.completed",
  "customer.subscription.created", // subscriptions made outside Checkout (dashboard, API)
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.payment_failed",
  "invoice.paid",
]);

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return NextResponse.json({ error: "unsigned" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }
  if (!HANDLED.has(event.type)) return NextResponse.json({ received: true });

  const db = serviceClient();
  const { data: seen } = await db.from("stripe_events").select("id").eq("id", event.id).maybeSingle();
  if (seen) return NextResponse.json({ received: true, duplicate: true });

  try {
    await handle(event);
  } catch (e) {
    // 500 makes Stripe retry; nothing was recorded as processed.
    console.error("stripe webhook failed", { type: event.type, id: event.id, message: (e as Error).message });
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
  await db.from("stripe_events").insert({ id: event.id, type: event.type });
  return NextResponse.json({ received: true });
}

async function handle(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object;
      if (s.mode !== "subscription" || !s.subscription || !s.client_reference_id) return;
      await serviceClient()
        .from("workspaces")
        .update({ stripe_customer_id: idOf(s.customer) })
        .eq("id", s.client_reference_id);
      return syncSubscription(idOf(s.subscription)!);
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      return syncSubscription(event.data.object.id);
    case "invoice.payment_failed":
      return paymentFailed(idOf(event.data.object.customer));
    case "invoice.paid": {
      const customer = idOf(event.data.object.customer);
      if (customer) await serviceClient().from("workspaces").update({ payment_failed_at: null }).eq("stripe_customer_id", customer);
      return;
    }
  }
}

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : (v?.id ?? null));

// Always re-reads the subscription from Stripe: events can arrive out of
// order, and the current state is what the workspace must mirror.
async function syncSubscription(subscriptionId: string) {
  const sub = await stripe().subscriptions.retrieve(subscriptionId);
  const db = serviceClient();
  const ws = sub.metadata?.workspace_id;
  const customer = idOf(sub.customer);
  const patch = { ...billingFromSubscription(sub), stripe_customer_id: customer };
  const q = db.from("workspaces").update(patch);
  const { error } = await (ws ? q.eq("id", ws) : q.eq("stripe_customer_id", customer!));
  if (error) throw new Error(`workspace sync: ${error.message}`);
}

// Flags the workspace (banner in the app) and emails its admins, once per
// failure streak: Stripe's Smart Retries may fail several times in a row.
async function paymentFailed(customer: string | null) {
  if (!customer) return;
  const db = serviceClient();
  const { data: flagged } = await db
    .from("workspaces")
    .update({ payment_failed_at: new Date().toISOString() })
    .eq("stripe_customer_id", customer)
    .is("payment_failed_at", null)
    .select("id");
  const ws = flagged?.[0]?.id;
  if (!ws) return; // unknown customer, or already flagged and emailed

  const { RESEND_API_KEY, CONTACT_FROM_EMAIL } = process.env;
  const to = await adminEmails(ws);
  if (!RESEND_API_KEY || !CONTACT_FROM_EMAIL || to.length === 0) return;
  const { error } = await new Resend(RESEND_API_KEY).emails.send({
    from: CONTACT_FROM_EMAIL,
    to,
    subject: "Tokup: your payment didn't go through",
    text: [
      "We couldn't charge your card for your Tokup subscription.",
      "",
      "Stripe will retry automatically over the next few days. To avoid losing your plan, update your payment method:",
      "https://tokup.dev/app/settings",
      "",
      "You receive this because you're an admin of this Tokup workspace.",
    ].join("\n"),
  });
  if (error) console.error("payment failed email failed", { ws, name: error.name });
}
