# 20 · Chat search and filters in the sidebar

> Status: **Not started** · Issue #10 · Labels: `type: feature`, `area: chat`, `area: ui`, `difficulty: easy`

## Problem
After a few weeks a project has dozens of chats.

## What to build
A search box at the top of the sidebar to filter chats by title (and optionally message text), with filters for "Mine only" and semester.

## User story
As a consultant, I want to type "survey" and see only chats about the survey, or show only my own chats.

## Acceptance criteria
- [ ] Search input filters the sidebar instantly by chat title (client-side, case-insensitive)
- [ ] Toggle "Mine only"
- [ ] Semester filter (All / current / each past semester)
- [ ] Optional: Enter runs a server-side search over message content (`ilike` on `messages.content`, RLS applies) and shows matching chats
- [ ] Empty state: "No chats match" with a clear-filter button
- [ ] Logic lives in `sidebarModel.ts` as pure functions with tests

## Files you'll likely touch
- `src/features/01-chat/Sidebar.tsx`
- `src/features/01-chat/sidebarModel.ts` (+ test)
- `src/features/20-chat-search-filters/SPEC.md`

## Data model changes
None.

## Access-rule implications
None: filtering only narrows what RLS already returned.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
Vitest for the filter function (title match, mine-only, semester).

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Keep the current-semester projects expanded when a search is active

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
