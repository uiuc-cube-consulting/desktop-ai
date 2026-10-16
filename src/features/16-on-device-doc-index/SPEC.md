# 16 · On-device document index

> Status: **Not started** · Issue #6 · Labels: `type: feature`, `area: rag`, `area: drive`, `area: desktop`, `difficulty: hard`

_Updated Oct 16, 2026:_ since #59, long Drive files are chunked and embedded on the laptop at question time with vectors cached on disk (`src/features/03-drive-search/excerpt.ts`); PDF/Office extraction exists (`extractDocument()`, #50). Build the index on top of these.

## Problem
Drive `fullText contains` is keyword search. Questions phrased differently from the document miss it.

## What to build
Optional, per-user local embedding index of a user's most-used Drive folders, stored **only on the laptop**, so Drive search can find documents by meaning rather than exact keywords.

## User story
As a consultant, I want to opt in to indexing my project folder on my laptop so the assistant finds the right document even when I don't remember its wording.

## Acceptance criteria
- [ ] Opt-in per project folder in Settings; shows size and progress; can be paused and deleted
- [ ] Index stored in the app data dir (e.g. SQLite + sqlite-vec, or a flat file per folder); **never uploaded**
- [ ] Incremental refresh using Drive `changes` or `modifiedTime`; respects the user's Drive permissions (only files they can read)
- [ ] Retrieval merges local-index hits with Supabase chunks and live Drive search in `gatherContext`, as `kind: 'drive'` sources
- [ ] PRIVACY.md updated (still nothing leaves the laptop)
- [ ] Clear-index button; index is deleted on sign-out

## Files you'll likely touch
- `src-tauri/src/*` (storage + vector search commands), Cargo.toml
- `src/features/16-on-device-doc-index/*`
- `src/features/02-rag/answer.ts, retrievalScope.ts`
- `src/features/06-setup-and-models/SettingsPage.tsx`
- `docs/PRIVACY.md, docs/ARCHITECTURE.md`

## Data model changes
None in Supabase.

## Access-rule implications
If a user loses Drive access to a file, the local index must drop it on next refresh. Document the lag.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
Vitest for chunk/merge logic; Rust unit tests for the index; manual test plan in the PR.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Embedding thousands of chunks on a laptop takes time and battery: throttle and show progress
- Encrypt-at-rest isn't free; OS disk encryption (FileVault/BitLocker) is the baseline. Document it
- Depends on issue 15 for PDF/DOCX/PPTX text

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
