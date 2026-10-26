-- Daily spend and tokens per model for a workspace. security invoker: runs as
-- the caller, so RLS (workspace membership) still applies.
-- ponytail: days are UTC; add a workspace timezone when teams outside Europe care.
create function usage_daily(ws uuid, p_from timestamptz, p_to timestamptz)
returns table (day date, model text, cost_usd numeric, tokens bigint, requests bigint, unpriced bigint)
language sql stable security invoker set search_path = public
as $$
  select (ts at time zone 'utc')::date,
         model,
         coalesce(sum(cost_usd), 0),
         sum(input_tokens + output_tokens + cache_read_tokens + cache_creation_tokens)::bigint,
         count(*),
         count(*) filter (where cost_usd is null)
  from api_requests
  where workspace_id = ws and ts >= p_from and ts < p_to
  group by 1, 2
  order by 1, 2
$$;
