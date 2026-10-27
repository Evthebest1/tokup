-- Throttle for budget-alert checks triggered by incoming telemetry (lib/alerts.ts).
alter table workspaces add column alerts_checked_at timestamptz;
