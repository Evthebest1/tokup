-- Deleting a user must never be blocked by the audit trail of fixes they applied.
alter table applied_actions drop constraint applied_actions_applied_by_fkey;
alter table applied_actions
  add constraint applied_actions_applied_by_fkey foreign key (applied_by) references auth.users on delete set null;
