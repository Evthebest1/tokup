-- Returns the caller's workspace, creating it (and the admin membership) on
-- first sign-in. v1: one workspace per admin. Concurrent first loads are
-- serialized by a per-user advisory lock so only one workspace is created.
create function ensure_workspace(default_name text) returns uuid
  language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  ws uuid;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  perform pg_advisory_xact_lock(hashtext('ensure_workspace:' || uid::text));

  select workspace_id into ws from members where user_id = uid order by created_at limit 1;
  if ws is not null then
    return ws;
  end if;

  insert into workspaces (name) values (left(coalesce(nullif(trim(default_name), ''), 'My workspace'), 80))
    returning id into ws;
  insert into members (workspace_id, user_id, role) values (ws, uid, 'admin');
  return ws;
end;
$$;

revoke execute on function ensure_workspace(text) from public, anon;
grant execute on function ensure_workspace(text) to authenticated;
