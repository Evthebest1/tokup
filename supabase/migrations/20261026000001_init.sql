-- Tokup v1 schema. Claude Code only; telemetry arrives through the hosted
-- ingestion endpoint (OTLP), with the Admin Analytics API as a secondary
-- reconciliation source. All workspace data is isolated by RLS on membership.

-- ── Workspaces & membership ─────────────────────────────────────────────
create table workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  -- 'subscription' seats pay a flat fee, so their cost is shown as API-equivalent.
  billing_mode text not null default 'api' check (billing_mode in ('api', 'subscription')),
  created_at timestamptz not null default now()
);

create table members (
  workspace_id uuid not null references workspaces on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'admin' check (role in ('admin')), -- v1: admin only
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create function is_member(ws uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from members where workspace_id = ws and user_id = auth.uid()) $$;

-- ── Identities seen in telemetry (not Tokup logins) ─────────────────────
create table developers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces on delete cascade,
  email text not null,
  display_name text,
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);

-- Bearer tokens for the hosted ingestion endpoint. Only the SHA-256 is stored.
create table ingest_tokens (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces on delete cascade,
  token_hash text not null unique,
  label text not null default 'default',
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- Admin API key itself lives in Supabase Vault (secret name = vault_secret_name).
create table integrations (
  workspace_id uuid not null references workspaces on delete cascade,
  kind text not null check (kind in ('claude_code_otel', 'anthropic_admin_api')),
  status text not null default 'pending' check (status in ('pending', 'connected', 'error')),
  vault_secret_name text,
  last_event_at timestamptz,
  last_error text,
  primary key (workspace_id, kind)
);

-- ── ModelCatalog (spec §3/§5): never hardcode prices in app code ─────────
-- Hand-maintained in v1. Versioned by effective_from so a reprice never
-- rewrites historical cost. Only 'confirmed' rows are used for billing math.
create table model_catalog (
  model_id text not null,               -- normalized id as seen in telemetry, e.g. claude-opus-5-5
  effective_from date not null,
  provider text not null default 'anthropic',
  display_name text not null,
  tier text not null check (tier in ('top', 'mid', 'small')),
  -- USD per million tokens
  price_input numeric(10,4) not null,
  price_output numeric(10,4) not null,
  price_cache_read numeric(10,4) not null,
  price_cache_write_5m numeric(10,4) not null,
  price_cache_write_1h numeric(10,4) not null,
  context_window integer not null,
  -- Prompt-length pricing (Haiku 5.5): prompts over the threshold pay all
  -- categories × multiplier.
  long_context_threshold integer,
  long_context_multiplier numeric(6,3),
  -- Fast mode multiplier on all categories (null = no fast mode).
  fast_multiplier numeric(6,3),
  released_at date,
  deprecated_at date,
  status text not null default 'pending' check (status in ('pending', 'confirmed')),
  source_url text,
  primary key (model_id, effective_from)
);

-- ── Usage facts ─────────────────────────────────────────────────────────
-- A "task" in v1 is a Claude Code session (no task concept exists upstream;
-- prompt text is redacted by default).
create table sessions (
  id text primary key,                  -- Claude Code session.id
  workspace_id uuid not null references workspaces on delete cascade,
  developer_id uuid references developers on delete set null,
  project text,                         -- from OTEL_RESOURCE_ATTRIBUTES / repo attrs
  terminal_type text,
  started_at timestamptz not null,
  last_event_at timestamptz not null
);
create index on sessions (workspace_id, started_at desc);

create table api_requests (
  id text primary key,                  -- request_id
  workspace_id uuid not null references workspaces on delete cascade,
  session_id text not null references sessions on delete cascade,
  ts timestamptz not null,
  model text not null,
  speed text,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  cache_read_tokens bigint not null default 0,
  cache_creation_tokens bigint not null default 0,
  cost_usd numeric(14,6),               -- Tokup's cost from ModelCatalog; null = model not in catalog
  vendor_cost_usd numeric(14,6),        -- cost_usd as reported by Claude Code, kept for reconciliation
  duration_ms integer
);
create index on api_requests (workspace_id, ts desc);
create index on api_requests (session_id, ts);

create table tool_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references workspaces on delete cascade,
  session_id text not null references sessions on delete cascade,
  ts timestamptz not null,
  tool_name text not null,
  success boolean,
  unique (session_id, ts, tool_name)
);

-- Daily per-developer rows from the Admin Analytics API (secondary source).
create table daily_usage (
  workspace_id uuid not null references workspaces on delete cascade,
  developer_id uuid not null references developers on delete cascade,
  date date not null,
  model text not null,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  cache_read_tokens bigint not null default 0,
  cache_creation_tokens bigint not null default 0,
  vendor_cost_usd numeric(14,6),
  primary key (workspace_id, developer_id, date, model)
);

-- Session totals derived on read (no counters to drift).
create view session_stats with (security_invoker = true) as
select s.id, s.workspace_id, s.developer_id, s.project, s.started_at, s.last_event_at,
       count(r.id) as request_count,
       coalesce(sum(r.input_tokens), 0) as input_tokens,
       coalesce(sum(r.output_tokens), 0) as output_tokens,
       coalesce(sum(r.cache_read_tokens), 0) as cache_read_tokens,
       coalesce(sum(r.cache_creation_tokens), 0) as cache_creation_tokens,
       coalesce(sum(r.cost_usd), 0) as cost_usd,
       mode() within group (order by r.model) as primary_model
from sessions s left join api_requests r on r.session_id = s.id
group by s.id;

-- ── Diagnose / Intervene ────────────────────────────────────────────────
create table findings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces on delete cascade,
  rule_id text not null,
  severity text not null check (severity in ('high', 'medium', 'low')),
  subject_type text not null check (subject_type in ('session', 'developer', 'workspace', 'day')),
  subject_id text not null,
  params jsonb not null default '{}',   -- numbers the UI renders into localized copy
  est_weekly_savings_usd numeric(12,2),
  fix_kind text not null check (fix_kind in ('apply', 'recommend')),
  status text not null default 'open' check (status in ('open', 'dismissed', 'pending_verification', 'applied')),
  dedupe_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, dedupe_key)
);
create index on findings (workspace_id, status);

-- Audit log of every apply/revert; also the track record v2 autonomy needs.
create table applied_actions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces on delete cascade,
  finding_id uuid not null references findings on delete cascade,
  action text not null,                 -- e.g. 'route_model'
  payload jsonb not null,               -- policy + the settings snippet shown
  applied_by uuid references auth.users,
  applied_at timestamptz not null default now(),
  verified_at timestamptz,
  reverted_at timestamptz
);

create table budgets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces on delete cascade,
  name text not null,
  scope text not null check (scope in ('workspace', 'project', 'developer')),
  scope_value text,                     -- project name or developer id; null for workspace
  cap_usd numeric(12,2),
  cap_tokens bigint,
  session_cap_usd numeric(12,2),        -- per-session ceiling ("per-task budget" in v1)
  alert_thresholds numeric[] not null default '{0.8,1.0}',
  created_at timestamptz not null default now(),
  check (cap_usd is not null or cap_tokens is not null),
  check ((scope = 'workspace') = (scope_value is null))
);

create table budget_alerts (
  budget_id uuid not null references budgets on delete cascade,
  period text not null,                 -- 'YYYY-MM', or 'session:<id>' for ceilings
  threshold numeric not null,
  sent_at timestamptz not null default now(),
  primary key (budget_id, period, threshold)
);

-- ── RLS ─────────────────────────────────────────────────────────────────
-- Ingestion and background jobs use the service role (bypasses RLS).
-- Signed-in admins read their workspace; writes from the UI go through
-- server actions that re-check membership via these policies.
alter table workspaces enable row level security;
alter table members enable row level security;
alter table developers enable row level security;
alter table ingest_tokens enable row level security;
alter table integrations enable row level security;
alter table model_catalog enable row level security;
alter table sessions enable row level security;
alter table api_requests enable row level security;
alter table tool_events enable row level security;
alter table daily_usage enable row level security;
alter table findings enable row level security;
alter table applied_actions enable row level security;
alter table budgets enable row level security;
alter table budget_alerts enable row level security;

create policy "members read workspace" on workspaces for select using (is_member(id));
create policy "members update workspace" on workspaces for update using (is_member(id));
create policy "read own memberships" on members for select using (user_id = auth.uid());
create policy "catalog readable" on model_catalog for select to authenticated using (true);

create policy "member read" on developers for select using (is_member(workspace_id));
create policy "member read" on integrations for select using (is_member(workspace_id));
create policy "member read" on sessions for select using (is_member(workspace_id));
create policy "member read" on api_requests for select using (is_member(workspace_id));
create policy "member read" on tool_events for select using (is_member(workspace_id));
create policy "member read" on daily_usage for select using (is_member(workspace_id));
create policy "member read" on applied_actions for select using (is_member(workspace_id));
create policy "member read" on budget_alerts for select
  using (exists (select 1 from budgets b where b.id = budget_id and is_member(b.workspace_id)));
-- ingest_tokens: no client access at all; hashes are only touched server-side.

create policy "member all" on findings for all using (is_member(workspace_id)) with check (is_member(workspace_id));
create policy "member all" on budgets for all using (is_member(workspace_id)) with check (is_member(workspace_id));
create policy "member update" on developers for update using (is_member(workspace_id));
