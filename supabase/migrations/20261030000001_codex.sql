-- Codex CLI as a second ingested tool (addendum 2026-10-30), via its own
-- OpenTelemetry log export to the same ingestion endpoint as Claude Code.

-- Which tool a session came from. Existing rows are all Claude Code.
alter table sessions add column tool text not null default 'claude_code'
  check (tool in ('claude_code', 'codex'));

alter table integrations drop constraint integrations_kind_check;
alter table integrations add constraint integrations_kind_check
  check (kind in ('claude_code_otel', 'codex_otel', 'anthropic_admin_api'));

-- OpenAI long-context pricing raises output by a different factor (1.5×) than
-- input/cache (2×). Null = output uses long_context_multiplier like the rest.
alter table model_catalog add column long_context_output_multiplier numeric(6,3);
-- Unknown is better than guessed: the pricing page doesn't state it.
alter table model_catalog alter column context_window drop not null;

-- Hand-verified 2026-10-30 against https://developers.openai.com/api/docs/pricing
-- (Standard table). Column mapping: 30m write → price_cache_write_5m,
-- 12h write → price_cache_write_1h. Long context = over 272K input tokens:
-- input, cached input and writes ×2, output ×1.5.
-- context_window for gpt-6-luna from Codex's own models cache
-- (max_context_window); the others aren't published there for this account.
insert into model_catalog
  (model_id, effective_from, provider, display_name, tier,
   price_input, price_output, price_cache_read, price_cache_write_5m, price_cache_write_1h,
   context_window, long_context_threshold, long_context_multiplier, long_context_output_multiplier,
   fast_multiplier, status, source_url)
values
  ('gpt-6-astra',   '2026-10-30', 'openai', 'GPT-6 Astra',   'top',   10.00, 50.00, 1.00,  12.50, 25.00, null,   272000, 2, 1.5, null, 'confirmed', 'https://developers.openai.com/api/docs/pricing'),
  ('gpt-6-sol',     '2026-10-30', 'openai', 'GPT-6 Sol',     'mid',    2.00, 10.00, 0.20,   2.50,  5.00, null,   272000, 2, 1.5, null, 'confirmed', 'https://developers.openai.com/api/docs/pricing'),
  ('gpt-6.1-sol',   '2026-10-30', 'openai', 'GPT-6.1 Sol',   'mid',    2.00, 10.00, 0.10,   2.50,  5.00, null,   272000, 2, 1.5, null, 'confirmed', 'https://developers.openai.com/api/docs/pricing'),
  ('gpt-6.1-terra', '2026-10-30', 'openai', 'GPT-6.1 Terra', 'mid',    1.00,  5.00, 0.05,   1.25,  2.50, null,   272000, 2, 1.5, null, 'confirmed', 'https://developers.openai.com/api/docs/pricing'),
  ('gpt-6-luna',    '2026-10-30', 'openai', 'GPT-6 Luna',    'small',  0.10,  0.50, 0.01,  0.125,  0.25, 872000, 272000, 2, 1.5, null, 'confirmed', 'https://developers.openai.com/api/docs/pricing');

-- session_stats gains the tool (new column appended, as create or replace requires).
create or replace view session_stats with (security_invoker = true) as
select s.id, s.workspace_id, s.developer_id, s.project, s.started_at, s.last_event_at,
       count(r.id) as request_count,
       coalesce(sum(r.input_tokens), 0) as input_tokens,
       coalesce(sum(r.output_tokens), 0) as output_tokens,
       coalesce(sum(r.cache_read_tokens), 0) as cache_read_tokens,
       coalesce(sum(r.cache_creation_tokens), 0) as cache_creation_tokens,
       coalesce(sum(r.cost_usd), 0) as cost_usd,
       mode() within group (order by r.model) as primary_model,
       s.tool
from sessions s left join api_requests r on r.session_id = s.id
group by s.id;

-- ingest_batch: sessions carry their tool; each tool marks its own integration connected.
create or replace function ingest_batch(ws uuid, batch jsonb) returns void
  language plpgsql security definer set search_path = public
as $$
begin
  insert into developers (workspace_id, email)
  select distinct ws, s->>'identity'
  from jsonb_array_elements(batch->'sessions') s
  where s->>'identity' is not null
  on conflict (workspace_id, email) do nothing;

  insert into sessions (id, workspace_id, developer_id, project, terminal_type, started_at, last_event_at, tool)
  select s->>'id', ws, d.id, s->>'project', s->>'terminalType',
         (s->>'firstTs')::timestamptz, (s->>'lastTs')::timestamptz, coalesce(s->>'tool', 'claude_code')
  from jsonb_array_elements(batch->'sessions') s
  left join developers d on d.workspace_id = ws and d.email = s->>'identity'
  on conflict (id) do update set
    started_at    = least(sessions.started_at, excluded.started_at),
    last_event_at = greatest(sessions.last_event_at, excluded.last_event_at),
    developer_id  = coalesce(sessions.developer_id, excluded.developer_id),
    project       = coalesce(sessions.project, excluded.project),
    terminal_type = coalesce(sessions.terminal_type, excluded.terminal_type)
  -- A session id already owned by another workspace is never touched.
  where sessions.workspace_id = ws;

  -- Rows below only attach to sessions this workspace owns.
  insert into api_requests (id, workspace_id, session_id, ts, model, speed, input_tokens, output_tokens,
                            cache_read_tokens, cache_creation_tokens, cost_usd, vendor_cost_usd, duration_ms)
  select r->>'id', ws, r->>'sessionId', (r->>'ts')::timestamptz, r->>'model', r->>'speed',
         (r->>'input')::bigint, (r->>'output')::bigint, (r->>'cacheRead')::bigint, (r->>'cacheCreation')::bigint,
         (r->>'costUsd')::numeric, (r->>'vendorCostUsd')::numeric, (r->>'durationMs')::numeric::integer
  from jsonb_array_elements(batch->'requests') r
  join sessions s on s.id = r->>'sessionId' and s.workspace_id = ws
  on conflict (id) do nothing;

  insert into tool_events (workspace_id, session_id, ts, tool_name, success)
  select ws, t->>'sessionId', (t->>'ts')::timestamptz, t->>'toolName', (t->>'success')::boolean
  from jsonb_array_elements(batch->'tools') t
  join sessions s on s.id = t->>'sessionId' and s.workspace_id = ws
  on conflict (session_id, ts, tool_name) do nothing;

  insert into integrations (workspace_id, kind, status, last_event_at)
  select distinct ws, coalesce(s->>'tool', 'claude_code') || '_otel', 'connected', now()
  from jsonb_array_elements(batch->'sessions') s
  on conflict (workspace_id, kind) do update set status = 'connected', last_event_at = now(), last_error = null;
end;
$$;

revoke execute on function ingest_batch(uuid, jsonb) from public, anon, authenticated;
