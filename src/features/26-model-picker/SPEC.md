# 26 · Model picker & performance mode

> Status: **Built**. See README.md and INTEGRATION.md · Issue #16 · Labels: `type: feature`, `area: desktop`, `area: ui`, `difficulty: easy`

## Problem
On busy laptops the 8B model can be slow; on strong ones people may want a bigger model execs have approved.

## What to build
Let users switch between the configured models (e.g. 8B for quality, 4B for speed) and show tokens/sec, without leaving the exec-approved list.

## User story
As a consultant on battery, I want to switch to the fast model for quick drafting.

## Acceptance criteria
- [x] Settings: model dropdown listing only models from `app_config` (`chat_model`, `chat_model_small`, plus an optional `chat_models_allowed` array key)
- [x] Choice stored locally (localStorage is fine: not sensitive); default stays RAM-based
- [x] Picking a model that isn't downloaded offers to download it with progress
- [x] Tokens/sec shown (already computed: `ChatStats.tokensPerSecond`) in Settings as a recent average
- [x] `parseConfig` validates the new key

## Files you'll likely touch
- `src/features/06-setup-and-models/SettingsPage.tsx, useBackgroundModelSync.ts`
- `src/lib/config.ts` (+ test)
- `src/features/26-model-picker/*`

## Data model changes
Optional new `app_config` key `chat_models_allowed` (jsonb array).

## Access-rule implications
Users can only choose exec-approved models.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
Vitest: config parsing of the allowed list; choice resolution (saved choice not allowed anymore → falls back).

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Don't pull large models without asking: show the size first (`/api/show` or the registry)

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
