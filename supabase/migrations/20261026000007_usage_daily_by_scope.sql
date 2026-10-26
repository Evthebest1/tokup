-- Daily cost and tokens split by project and developer, for budgets scoped to
-- either. security invoker: RLS (workspace membership) applies to callers.
create function usage_daily_by_scope(ws uuid, p_from timestamptz, p_to timestamptz)
returns table (day date, project text, developer_id uuid, cost_usd numeric, tokens bigint)
language sql stable security invoker set search_path = public
as $$
  select (r.ts at time zone 'utc')::date,
         s.project,
         s.developer_id,
         coalesce(sum(r.cost_usd), 0),
         sum(r.input_tokens + r.output_tokens + r.cache_read_tokens + r.cache_creation_tokens)::bigint
  from api_requests r
  join sessions s on s.id = r.session_id
  where r.workspace_id = ws and r.ts >= p_from and r.ts < p_to
  group by 1, 2, 3
  order by 1
$$;
