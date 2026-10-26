-- ModelCatalog seed, hand-verified 2026-10-26 against
-- https://platform.claude.com/docs/en/about-claude/pricing
-- To reprice a model: INSERT a new row with a later effective_from. Never UPDATE
-- prices in place, or historical cost silently changes.
-- effective_from 2026-01-01 = "first recorded", not the model's release date.
-- Retired models (Opus 4/4.1, Sonnet 4, Haiku 3.5) are omitted.

insert into model_catalog
  (model_id, effective_from, display_name, tier,
   price_input, price_output, price_cache_read, price_cache_write_5m, price_cache_write_1h,
   context_window, long_context_threshold, long_context_multiplier, fast_multiplier,
   status, source_url)
values
  ('claude-fable-5-1',  '2026-01-01', 'Claude Fable 5.1',  'top', 10, 50, 0.25, 12.50, 20, 1000000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-mythos-5-1', '2026-01-01', 'Claude Mythos 5.1', 'top', 10, 50, 0.25, 12.50, 20, 1000000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-fable-5',    '2026-01-01', 'Claude Fable 5',    'top', 10, 50, 1.00, 12.50, 20, 1000000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-mythos-5',   '2026-01-01', 'Claude Mythos 5',   'top', 10, 50, 1.00, 12.50, 20, 1000000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-opus-5-5',   '2026-01-01', 'Claude Opus 5.5',   'top',  4, 20, 0.20,  5.00,  8, 1000000, null, null, 2, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-opus-5',     '2026-01-01', 'Claude Opus 5',     'top',  5, 25, 0.50,  6.25, 10, 1000000, null, null, 2, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-opus-4-8',   '2026-01-01', 'Claude Opus 4.8',   'top',  5, 25, 0.50,  6.25, 10, 1000000, null, null, 2, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-opus-4-7',   '2026-01-01', 'Claude Opus 4.7',   'top',  5, 25, 0.50,  6.25, 10, 1000000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-opus-4-6',   '2026-01-01', 'Claude Opus 4.6',   'top',  5, 25, 0.50,  6.25, 10, 1000000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-opus-4-5',   '2026-01-01', 'Claude Opus 4.5',   'top',  5, 25, 0.50,  6.25, 10,  200000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-sonnet-5-5', '2026-01-01', 'Claude Sonnet 5.5', 'mid',  2, 10, 0.10,  2.50,  4, 1000000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-sonnet-5',   '2026-01-01', 'Claude Sonnet 5',   'mid',  2, 10, 0.20,  2.50,  4, 1000000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-sonnet-4-6', '2026-01-01', 'Claude Sonnet 4.6', 'mid',  3, 15, 0.30,  3.75,  6, 1000000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-sonnet-4-5', '2026-01-01', 'Claude Sonnet 4.5', 'mid',  3, 15, 0.30,  3.75,  6,  200000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-haiku-5-5',  '2026-01-01', 'Claude Haiku 5.5',  'small', 0.10, 0.50, 0.01, 0.125, 0.20, 1000000, 100000, 5, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-haiku-4-5',  '2026-01-01', 'Claude Haiku 4.5',  'small', 1, 5, 0.10, 1.25, 2, 200000, null, null, null, 'confirmed', 'https://platform.claude.com/docs/en/about-claude/pricing');
