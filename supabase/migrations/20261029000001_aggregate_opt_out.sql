-- Opt-out from anonymized, aggregated use of usage metadata (addendum §2:
-- consent secured from the first account). Default: included, per the privacy
-- policy's legitimate-interest basis. Nothing reads aggregate data yet.
alter table workspaces add column aggregate_opt_out boolean not null default false;
