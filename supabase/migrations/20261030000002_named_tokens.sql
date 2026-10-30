-- Named, independently revocable ingestion tokens: one per device or tool,
-- so adding one never disconnects the others. The table already allowed many
-- rows per workspace; the app used to revoke all but the newest.
alter table ingest_tokens add column last_used_at timestamptz;
update ingest_tokens set label = 'Default' where label = 'default';
alter table ingest_tokens alter column label set default 'Default';
create index on ingest_tokens (workspace_id) where revoked_at is null;
