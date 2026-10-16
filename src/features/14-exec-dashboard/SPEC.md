# 14 · Exec dashboard & org-wide search

> Status: **Not started** · Issue #4 · Labels: `type: feature`, `area: ui`, `area: rag`, `difficulty: medium`

_Updated Oct 16, 2026:_ an exec-only Admin page exists (`src/features/11-admin-console/`, #49). Put the dashboard there as a tab or next to it in the sidebar footer.

## Problem
Execs oversee every project but today can only browse one project at a time.

## What to build
An exec-only dashboard: search across all projects' chats and notes (keyword + semantic), plus an activity overview per project (chats this week, last activity, notes count).

## User story
As an exec, I want to type "pricing model" and see every project's chats and notes about it, and see at a glance which projects are active this week.

## Acceptance criteria
- [ ] Exec-only page, linked from the sidebar
- [ ] Search box: semantic search via `match_chunks(..., project_ids => null)` plus keyword search (Postgres full-text on `messages.content` and `project_notes.body`). Results grouped by project, linking to the chat/note
- [ ] Activity table: project, semester, # chats and # messages in the last 7/30 days, last activity, # notes, Drive folder linked yes/no
- [ ] Activity stats come from a SQL view or function that runs with the caller's permissions (SECURITY INVOKER), so non-execs who call it only see what RLS allows
- [ ] Works for 50+ projects without loading every message into the client

## Files you'll likely touch
- `src/features/14-exec-dashboard/*`
- `supabase/migrations/<new>_exec_dashboard.sql` (view/function, optional FTS index)
- `supabase/tests/<new>_exec_dashboard_test.sql`
- `src/App.tsx, src/features/01-chat/Sidebar.tsx`

## Data model changes
Optional `tsvector` generated columns + GIN indexes on `messages.content` / `project_notes.body`. A stats function with `security invoker`.

## Access-rule implications
Must not create a new path around RLS: no SECURITY DEFINER stats functions. Test that a consultant calling the stats function only gets their own projects.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
pgTAP for the function's visibility. Vitest for result grouping/ranking helpers.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- PostgREST aggregate queries are limited: an SQL function is easier
- Semantic search needs the query embedded locally first (reuse `retrieveChunks`)

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
