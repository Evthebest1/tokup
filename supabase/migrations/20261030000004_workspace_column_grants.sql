-- Signed-in members could update any workspace column through RLS, which
-- would let a user set plan = 'individual' themselves. Members may now update
-- only what Settings edits; billing and system columns are server-only
-- (service role, used by the Stripe webhook and the diagnostics job).
revoke update on workspaces from authenticated, anon;
grant update (name, billing_mode, aggregate_opt_out) on workspaces to authenticated;
