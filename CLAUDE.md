# Tokup

Token-cost observability for AI coding tools. v1 covers **Claude Code and Codex CLI**. Live at https://tokup.dev.
The product spec and prototypes live outside the repo, in `OneDrive/Documents/Tokup Build`:
- `tokup-spec.md` (§9 = v1 scope);
- `tokup-spec-codex-integration.md` (FR, 2026-10-30): Codex as the second tool. Its local-file and "migrate Claude Code off OTel" proposals were checked against real data and **not adopted**; see Architecture below;
- `tokup-spec-addendum-2026-10-29.md` (FR): overrides the spec where they conflict. Target = solo devs + small startup teams (no large companies), Individual becomes a paid self-serve tier ($15/mo directional, Stripe still deferred), learned rules, consent for an anonymized aggregate dataset;
- `tokup-homepage-source.dc.html` and `tokup-dashboard-source.dc.html`.

## Stack
- Next.js 15 (App Router, TypeScript), Tailwind v4 + shadcn/ui themed to the brand tokens in `app/globals.css`, Recharts.
- Supabase: Postgres + Auth, RLS by workspace membership, project in Paris (eu-west-3).
- Vercel: functions pinned to `cdg1`; every push to `main` deploys to production.
- Resend: transactional email, and Supabase's custom SMTP. Sends from `noreply@tokup.dev`.

## Architecture
- **Ingestion endpoint** (`app/api/ingest/otlp/v1/logs`): receives the OpenTelemetry log exports of Claude Code and Codex CLI (OTLP/HTTP JSON, bearer ingest token, stored hashed). One pipeline, no local agent.
  - `parseOtlpJson()` in `lib/ingest/otlp.ts` applies an attribute allowlist *during* `JSON.parse`, and `parseLogs()` turns the result into rows. Anything not on the allowlist (Codex's always-on tool `arguments`/`output`, prompts, log bodies) never exists as a parsed object.
  - Codex events are `codex.*`: session = `conversation.id`; one `codex.sse_event` (kind `response.completed`) per model response; request id = `codex:<conversation>:<event.timestamp>` (Codex has none). OpenAI counts cached tokens inside input, so input is stored uncached-only. Codex can't tag projects.
  - Decided 2026-10-30 against real data: Claude Code stays on OTel. Its local transcripts do carry the model per message, but they repeat each message once per content block and miss internal calls. Codex's OTel export was verified on a live capture (matches its session file exactly, covers `codex exec`).
  - `sessions.tool` (`claude_code` | `codex`); each tool gets its own `integrations` row.
- **Ingestion tokens** are named and independent (one per machine or tool): creating one never revokes others; each can be revoked alone. `last_used_at` is touched by the endpoint at most every 5 min per token per instance (`touchToken`). Settings shows "Last event" per tool.
- Config is read at process start: Claude Code sessions already open, and Codex's background app-server process, keep the old settings until restarted. The setup steps say so.
  - `ingest_batch()` (SQL) writes it idempotently and never crosses workspaces.
  - Call it the "ingestion endpoint". "Local collector" means only the deferred on-machine enforcement layer.
- **ModelCatalog** (`model_catalog` table, `lib/catalog.ts`): the only source of prices. Versioned by `effective_from`; never UPDATE prices in place. Unknown models stay unpriced, never guessed.
  - Cache writes are priced at the 1h rate when that reproduces Claude Code's own `cost_usd`.
  - OpenAI rows (`provider = 'openai'`): 30m write → `price_cache_write_5m`, 12h write → `price_cache_write_1h`, default short TTL; long context (>272K) uses `long_context_output_multiplier` for output. Verified by hand against https://developers.openai.com/api/docs/pricing.
- **Diagnose**: 5 pure rules in `lib/rules/`. **All thresholds live in `lib/rules/thresholds.ts` and are provisional.** Retune on real usage.
  - **Model routing** (`lib/rules/model-routing.ts`; replaced `oversized_model` + `learned_routing`, whose ids remain only on old findings): one finding per tool + project, in exactly two states (`params.confidence`).
    - `general`: Tokup's heuristic (short, low-output, recurring top-tier sessions over 7 days), priced at `ROUTING_TARGET[tool]` (Claude → Sonnet 5.5, Codex → GPT-6.1 Sol). Decided: a conservative one-tier step-down for both tools; don't swap Codex to the cheaper Terra without evidence.
    - `proven`: the account's own 28 days show sessions of the same shape on a cheaper model of the same tool, with tool success no worse, and top-tier ones within `LEARNED.recentDays` (14). Wins over general; same dedupe key, so it upgrades in place.
    - A finding dismissed as `general` reopens once when it becomes `proven` (`reopenOnUpgrade`); a dismissed proven one stays dismissed. Tools are never compared with each other.
    - Apply in both states: Claude → `"model"` in `.claude/settings.json`; Codex → top-level `model = "…"` in `~/.codex/config.toml`. The confidence label is shown prominently wherever Apply appears (`Callout` for general). Evan's rule: never let the state be skimmable.
    - Per-account tuning (`lib/rules/tuning.ts`): a rule dismissed 3+/6+ times in 28 days with no applied fix gets its USD floor ×2/×4 (`floorUsd`).
    - The JEV-style "replace classification calls with a classifier" idea is deliberately not built: OTel has no prompt content, Claude Code's calls can't be swapped, and it targets SDK workloads (spec §4 excludes them).
  - `lib/diagnostics.ts` runs them when the dashboard opens (if the last run is over 1h old) and in the daily Vercel cron (`/api/cron/diagnostics`, `CRON_SECRET`).
- **Forecast** (`lib/forecast.ts`):
  - as-is = month-to-date + trailing 7×24h rate × days left;
  - if-fixed subtracts open findings' weekly savings within the budget's scope.
- **Apply fix** (`lib/apply.ts`): snippet + verify. Logged in `applied_actions`, marked applied only when telemetry shows the change, and reversible.
- **Billing** (Stripe, addendum `tokup-spec-stripe-integration.md`). **Test mode only** until launch (`sk_test_`); live keys need the micro-entreprise registration and an accountant-confirmed VAT status first.
  - Checkout + Customer Portal, no custom payment UI. `scripts/stripe-setup.mjs` (idempotent) creates products, prices (lookup keys `individual_monthly`, `individual_annual`, `team_annual_seat`), the portal configuration and the webhook endpoint.
  - `app/api/stripe/webhook`: signature-verified, idempotent (`stripe_events`), and re-reads the subscription from Stripe on every event (order-safe). `billingFromSubscription` (`lib/billing.ts`) is the single mapping onto `workspaces.plan` and related columns.
  - Gates read the workspace row only, never Stripe: `entitled(ws, "model_routing")` (individual/team while active, trialing or past_due).
  - Decided 2026-10-30:
    - free = everything except model routing;
    - Team is built but not purchasable in the app until member invites exist;
    - no coupons (the startup banner was removed);
    - Stripe Tax is built but off (`STRIPE_TAX_ENABLED`).
  - Pricing → `/subscribe?plan=…` → (sign-up, cookie, middleware) → Settings Billing card. Checkout always starts from an explicit click.
- **Auth**: passwordless email (`/sign-up` creates accounts, `/sign-in` never does) plus Google, gated by `AUTH_GOOGLE_ENABLED=1`.
  - Email links use `token_hash` (custom templates) and work on any device.
  - One workspace per admin (`ensure_workspace()`).
- **i18n**: EN/FR dictionaries in `lib/i18n/site.ts` (homepage) and `lib/i18n/app.ts` (product). No hardcoded UI strings.

- **Aggregate dataset consent**: `workspaces.aggregate_opt_out` (Settings toggle; default = included, legitimate interest). /privacy, /terms and /dpa reserve anonymized, aggregated use. No aggregate pipeline exists yet; any future one must exclude opted-out workspaces.
  - **Deferred, not rejected (addendum §2):** Harness²-style automatic harness rewriting. It unlocks under the same conditions as autonomous v2: a recommend-only trust track record plus enough real usage. Keep it as an open point in roadmap reviews.
  - **⚠ Also for the lawyer:** Codex's export always includes command text, which reaches the endpoint and is discarded on parse (disclosed in /privacy, /dpa, /docs). Confirm that disclosure is sufficient.
  - **⚠ Needs a real lawyer's review before the aggregate data is put to any real use** (a published benchmark report, training a classifier, any licensing). That review is not needed for launch, but the generated privacy/terms text must not stand in for it once the data gets used. Licensing data to third parties is not covered at all.

## Commands
- `npm run dev -- -p 3100` runs locally. Don't run `npm run build` while dev is running: they share `.next`.
- `npm test` runs vitest. DB tests use PGlite with all migrations (`tests/db.ts`).
- `npx tsc --noEmit` and `npm run lint` must pass.
- `npx tsx scripts/dry-run-rules.mts <workspace-id>` runs the Diagnose rules on real data in memory (read-only).
- `npm run db:migrate` applies `supabase/migrations/*.sql` to the DB in `SUPABASE_DB_URL` (`.env.local`).
- Vercel CLI is logged in. Use scope `budeva` and project `tokup`. In Git Bash, prefix `vercel api` calls with `MSYS_NO_PATHCONV=1`.

## House rules
- Commit only after tests, typecheck and lint pass; gate commands with `&&`. End commit messages with the Co-Authored-By line.
- Brand (spec §7):
  - green = savings/positive, yellow = attention, orange = urgency/breach, red = critical only;
  - yellow/orange text fails contrast on the light surface, so color goes on bars, dots and borders;
  - mono font only for data and the logo.
- Charts: one measure per chart, single-series spend in neutral ink; identity comes from labels, never color alone.
- **Ingest path, raw bodies:** nothing may read, log, forward or store a raw request body on `/api/ingest`. Middleware must never match it (see `middleware.ts`). Add no log drain, APM or error tracker that captures request bodies. If error tracking is ever added, drop request data for `/api/ingest` (e.g. Sentry `beforeSend`). New attributes must be added to the allowlist in `lib/ingest/otlp.ts` deliberately.
- **Workspace columns:** members may only UPDATE `name`, `billing_mode` and `aggregate_opt_out` (column grants, migration `…000004`). Billing and system columns are written only with the service role. A new user-editable column must be granted explicitly; never grant `plan` or the billing fields.
- Secrets never appear in chat or commits. Pipe `.env.local` values to Vercel; never print them.
- Test with temporary `@tokup-test.invalid` users and delete them afterwards. Don't send real emails to fake addresses (bounces hurt Resend's sending reputation).
