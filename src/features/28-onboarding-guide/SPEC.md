# 28 · In-app onboarding guide

> Status: **Built** (v1.0). See README.md · Issue #18 · Labels: `type: feature`, `area: ui`, `difficulty: easy`, `good first issue`

## Problem
People need to trust the tool with NDA material and understand that chats are shared with their project.

## What to build
A short first-run walkthrough (after setup) explaining what's private, what's shared, and how to get good answers.

## User story
As a new consultant, I want a 60-second tour that tells me what stays on my laptop, who can see my chats, and how to use `/` templates and sources.

## Acceptance criteria
- [x] 3–5 steps shown once after first sign-in (re-openable from Settings → "Show the tour")
- [x] Content: model runs locally; chats are visible to your project team (and leads/execs); Drive is searched with your own access; notes make answers better; `/` templates; click citations
- [x] Copy reviewed against docs/PRIVACY.md and docs/ACCESS_MODEL.md (they're the source of truth)
- [x] Completion stored locally

## Files you'll likely touch
- `src/features/28-onboarding-guide/*`
- `src/App.tsx`
- `src/features/06-setup-and-models/SettingsPage.tsx`

## Data model changes
None.

## Access-rule implications
Copy must match the real rules: if ACCESS_MODEL.md changes, update the tour.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
Vitest for the "should show tour" logic.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Keep it skippable
- Don't over-promise: say "never sent to an AI company", not "never leaves your laptop" (chats do go to Supabase)

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
