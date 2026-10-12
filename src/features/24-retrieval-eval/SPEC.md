# 24 · Retrieval eval set

> Status: **Not started** · Issue #14 · Labels: `type: feature`, `area: rag`, `difficulty: medium`

## Problem
We change chunking, prompts and models without knowing if retrieval got better or worse.

## What to build
A fixed set of questions with expected sources over the seed data, and a script that reports retrieval hit rate, run in CI.

## User story
As a developer changing chunk size, I want CI to tell me if hit@5 dropped.

## Acceptance criteria
- [ ] `eval/retrieval.yaml`: ~30 questions over richer **fake** seed notes/chats, each with expected source IDs
- [ ] Script `npm run eval:retrieval`: embeds questions, calls `match_chunks` as a seeded user, reports hit@1/hit@5/MRR
- [ ] CI job (optional/allowed-to-fail at first) running against local Supabase with Ollama + `nomic-embed-text` (or a deterministic stub embedder for CI, with a real-model run documented for local use)
- [ ] Results printed as a table; threshold configurable

## Files you'll likely touch
- `eval/*` (new)
- `scripts/eval-retrieval.mjs`
- `supabase/seed.sql` (more fake notes/chats)
- `.github/workflows/ci.yml`
- `src/features/24-retrieval-eval/SPEC.md`

## Data model changes
Seed additions only (fake data).

## Access-rule implications
Run as a seeded member to exercise RLS too.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
The eval itself; plus a unit test for the metric calculations.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Pulling Ollama models in CI is slow: cache the model or use a stub embedder for the CI gate
- Seed IDs are used by pgTAP tests: append, don't change existing IDs

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
