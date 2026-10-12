# 18 · Project notes upgrade

> Status: **Not started** · Issue #8 · Labels: `type: feature`, `area: ui`, `difficulty: easy`, `difficulty: medium`

## Problem
Notes are the highest-quality context the assistant gets, so they should be pleasant to maintain.

## What to build
Rich markdown editor with live preview, pinning important notes to the top, and note history (who changed what, and restore).

## User story
As an SC, I want to pin the scope note, preview my markdown while editing, and see who changed the client contacts last week.

## Acceptance criteria
- [ ] Editor with a Write/Preview toggle (or split view) and basic toolbar (bold, list, link, heading); keep it lightweight
- [ ] `pinned` boolean on notes; pinned notes show first; only note writers can pin
- [ ] History: `project_note_versions` table written by a trigger on update; a History drawer shows versions with author and time; Restore creates a new version
- [ ] Re-embedding still happens on save and on restore

## Files you'll likely touch
- `src/features/04-project-notes/ProjectInfo.tsx, notesApi.ts`
- `src/features/18-project-notes-upgrade/*`
- `supabase/migrations/<new>_note_history.sql`
- `supabase/tests/<new>_note_history_test.sql`

## Data model changes
`project_notes.pinned boolean default false`; new table `project_note_versions (id, note_id, title, body, category, edited_by, edited_at)` filled by a SECURITY DEFINER trigger.

## Access-rule implications
Versions readable exactly when the note's project is readable (`can_read_project`); nobody can insert/update versions directly (trigger only).

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
pgTAP: consultant on another project can't read versions; nobody can insert versions directly; update creates a version. Vitest for any editor helpers.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Keep `updated_at` trigger behaviour
- Big diffs: store full snapshots, not diffs (simpler, notes are small)

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
