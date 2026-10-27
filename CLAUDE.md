# Tokup

Token-cost observability for AI coding tools. v1 covers **Claude Code only**. Live at https://tokup.dev.
The product spec and prototypes live outside the repo, in `OneDrive/Documents/Tokup Build`:
- `tokup-spec.md` (§9 = v1 scope);
- `tokup-homepage-source.dc.html` and `tokup-dashboard-source.dc.html`.

## Stack
- Next.js 15 (App Router, TypeScript), Tailwind v4 + shadcn/ui themed to the brand tokens in `app/globals.css`, Recharts.
- Supabase: Postgres + Auth, RLS by workspace membership, project in Paris (eu-west-3).
- Vercel: functions pinned to `cdg1`; every push to `main` deploys to production.
- Resend: transactional email, and Supabase's custom SMTP. Sends from `noreply@tokup.dev`.

## Architecture
- **Ingestion endpoint** (`app/api/ingest/otlp/v1/logs`): receives Claude Code's OpenTelemetry log export (OTLP/HTTP JSON, bearer ingest token, stored hashed).
  - `lib/ingest/otlp.ts` parses it.
  - `ingest_batch()` (SQL) writes it idempotently and never crosses workspaces.
  - Call it the "ingestion endpoint". "Local collector" means only the deferred on-machine enforcement layer.
- **ModelCatalog** (`model_catalog` table, `lib/catalog.ts`): the only source of prices. Versioned by `effective_from`; never UPDATE prices in place. Unknown models stay unpriced, never guessed.
  - Cache writes are priced at the 1h rate when that reproduces Claude Code's own `cost_usd`.
- **Diagnose**: 5 pure rules in `lib/rules/`. **All thresholds live in `lib/rules/thresholds.ts` and are provisional.** Retune on real usage.
  - `lib/diagnostics.ts` runs them when the dashboard opens (if the last run is over 1h old) and in the daily Vercel cron (`/api/cron/diagnostics`, `CRON_SECRET`).
- **Forecast** (`lib/forecast.ts`):
  - as-is = month-to-date + trailing 7×24h rate × days left;
  - if-fixed subtracts open findings' weekly savings within the budget's scope.
- **Apply fix** (`lib/apply.ts`): snippet + verify. Logged in `applied_actions`, marked applied only when telemetry shows the change, and reversible.
- **Auth**: passwordless email (`/sign-up` creates accounts, `/sign-in` never does) plus Google, gated by `AUTH_GOOGLE_ENABLED=1`.
  - Email links use `token_hash` (custom templates) and work on any device.
  - One workspace per admin (`ensure_workspace()`).
- **i18n**: EN/FR dictionaries in `lib/i18n/site.ts` (homepage) and `lib/i18n/app.ts` (product). No hardcoded UI strings.

## Commands
- `npm run dev -- -p 3100` runs locally. Don't run `npm run build` while dev is running: they share `.next`.
- `npm test` runs vitest. DB tests use PGlite with all migrations (`tests/db.ts`).
- `npx tsc --noEmit` and `npm run lint` must pass.
- `npm run db:migrate` applies `supabase/migrations/*.sql` to the DB in `SUPABASE_DB_URL` (`.env.local`).
- Vercel CLI is logged in. Use scope `budeva` and project `tokup`. In Git Bash, prefix `vercel api` calls with `MSYS_NO_PATHCONV=1`.

## House rules
- Commit only after tests, typecheck and lint pass; gate commands with `&&`. End commit messages with the Co-Authored-By line.
- Brand (spec §7):
  - green = savings/positive, yellow = attention, orange = urgency/breach, red = critical only;
  - yellow/orange text fails contrast on the light surface, so color goes on bars, dots and borders;
  - mono font only for data and the logo.
- Charts: one measure per chart, single-series spend in neutral ink; identity comes from labels, never color alone.
- Secrets never appear in chat or commits. Pipe `.env.local` values to Vercel; never print them.
- Test with temporary `@tokup-test.invalid` users and delete them afterwards. Don't send real emails to fake addresses (bounces hurt Resend's sending reputation).
