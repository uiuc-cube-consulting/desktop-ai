# 13 · Semester rollover & archive

> Status: **Not started** · Issue #3 · Labels: `type: feature`, `area: supabase`, `area: ui`, `difficulty: medium`

## Problem
Twice a year execs need to switch the whole org over. Doing it by hand risks leaving two current semesters, orphaned projects, or PMs losing (or keeping) elevated access unexpectedly.

## What to build
Close a semester, archive its projects, start the next one, optionally carry members over, and give everyone a clean archive view for browsing past semesters.

## User story
As an exec at the start of a semester, I want a guided "Start new semester" flow that archives last semester's projects and sets up the new one, so leads' access and everyone's sidebar are right on day one.

## Acceptance criteria
- [ ] Exec-only "Start new semester" flow: name + dates → creates the semester, sets it current, and marks the previous semester's `active` projects `completed` (or `archived`, chosen in the flow)
- [ ] Optional carry-over: pick projects whose members should be copied to a new project in the new semester (roles copied, editable)
- [ ] Implemented as one SQL function `rollover_semester(...)` (SECURITY INVOKER, exec-checked) so it's atomic
- [ ] Sidebar: past semesters collapsed by default, with an "Archive" label. Archived projects are read-only in the UI (no new chats)
- [ ] Decide and document: can members still add chats to `completed`/`archived` projects? (Suggest: no new chats in `archived`, enforced in the DB via the filing trigger)
- [ ] docs/ACCESS_MODEL.md updated if any rule changes

## Files you'll likely touch
- `supabase/migrations/<new>_rollover.sql`
- `supabase/tests/<new>_rollover_test.sql`
- `src/features/13-semester-rollover/*`
- `src/features/01-chat/Sidebar.tsx, sidebarModel.ts`
- `src/features/11-admin-console/*` (if it exists by then)
- `src/lib/database.types.ts` (regenerate)

## Data model changes
Function `rollover_semester`. Possibly extend `enforce_chat_filing` to reject new chats in archived projects.

## Access-rule implications
`is_lead()` depends on `semesters.is_current`: after rollover, last semester's PMs lose browse access unless they lead a project now. That's intended, but call it out in the UI.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
pgTAP: only execs can run rollover; exactly one current semester afterwards; old PM no longer `is_lead()`; carried-over members exist with the right roles; (if implemented) chat insert into an archived project fails.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Wrap the whole rollover in one transaction (a single SQL function does this)
- `semesters_one_current` unique index: unset the old one first
- Projects are unique per (semester, name): carrying over "Acme" into a new semester is fine

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
