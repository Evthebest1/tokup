-- Applies one parsed OTLP export batch for a workspace. Called only by the
-- hosted ingestion endpoint with the service role. Idempotent: OTLP exporters
-- retry, so every insert tolerates duplicates.
--
-- batch = { sessions: [{id, identity, project, terminalType, firstTs, lastTs}],
--           requests: [{id, sessionId, ts, model, speed, input, output, cacheRead,
--                       cacheCreation, costUsd, vendorCostUsd, durationMs}],
--           tools:    [{sessionId, ts, toolName, success}] }
create function ingest_batch(ws uuid, batch jsonb) returns void
  language plpgsql security definer set search_path = public
as $$
begin
  insert into developers (workspace_id, email)
  select distinct ws, s->>'identity'
  from jsonb_array_elements(batch->'sessions') s
  where s->>'identity' is not null
  on conflict (workspace_id, email) do nothing;

  insert into sessions (id, workspace_id, developer_id, project, terminal_type, started_at, last_event_at)
  select s->>'id', ws, d.id, s->>'project', s->>'terminalType',
         (s->>'firstTs')::timestamptz, (s->>'lastTs')::timestamptz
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
  values (ws, 'claude_code_otel', 'connected', now())
  on conflict (workspace_id, kind) do update set status = 'connected', last_event_at = now(), last_error = null;
end;
$$;

revoke execute on function ingest_batch(uuid, jsonb) from public, anon, authenticated;
