-- When Diagnose rules last ran for the workspace (drives re-run-if-stale).
alter table workspaces add column diagnostics_ran_at timestamptz;
