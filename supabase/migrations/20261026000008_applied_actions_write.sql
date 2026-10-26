-- Admins record and revert fixes they apply (audit log; never deleted).
create policy "member insert" on applied_actions for insert with check (is_member(workspace_id));
create policy "member update" on applied_actions for update using (is_member(workspace_id)) with check (is_member(workspace_id));
