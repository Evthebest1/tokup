-- Stripe billing (addendum 2026-10-30). Stripe is the source of truth; these
-- columns mirror it via webhooks and are the only thing feature gates read.
alter table workspaces
  add column plan text not null default 'free' check (plan in ('free', 'individual', 'team')),
  add column billing_interval text check (billing_interval in ('month', 'year')),
  add column seats integer,
  add column subscription_status text,          -- Stripe's status: active, past_due, canceled, …
  add column current_period_end timestamptz,
  add column cancel_at_period_end boolean not null default false,
  add column stripe_customer_id text unique,
  add column stripe_subscription_id text unique,
  add column payment_failed_at timestamptz;

-- Webhook idempotency: Stripe may deliver an event more than once.
create table stripe_events (
  id text primary key,                          -- Stripe event id (evt_…)
  type text not null,
  received_at timestamptz not null default now()
);
alter table stripe_events enable row level security; -- service role only; no policies
