# 13 · Semester rollover & archive

> Status: **Partly built: semesters and "Make current" shipped in the admin console (#49); the end-of-semester flow is left** · Issue #3 · Labels: `type: feature`, `area: supabase`, `area: ui`, `difficulty: medium`

## Problem
Twice a year execs need to switch the whole org over. Doing it by hand risks leaving two current semesters, orphaned projects, or PMs losing (or keeping) elevated access unexpectedly.

## What to build
Close a semester, archive its projects, start the next one, optionally carry members over, and give everyone a clean archive view for browsing past semesters.

## User story
As an exec at the start of a semester, I want a guided "Start new semester" flow that archives last semester's projects and sets up the new one, so leads' access and everyone's sidebar are right on day one.

## Acceptance criteria
**Already exists (#49):**
- **Admin → Semesters:** create and edit semesters; **Make current** calls `set_current_semester()`, which is atomic and exec-only
- **Admin → Projects & teams:** each project's **status** (active / completed / archived) can be changed one at a time
- **Pending memberships:** people can be added to a project by email before they sign in
- **PM/SC browse access** already follows the current semester (`is_lead()`)

**Left to build:**
- [ ] **"End semester" flow** in Admin → Semesters: pick the outgoing semester, then mark all of its `active` projects `completed` (or `archived`) in one action, with a confirm dialog listing what changes
- [ ] **Carry teams over:** for chosen projects, create a project in the new semester with the same members and roles (editable before confirming). Reuse `admin_add_project_member` or a new `rollover_projects(...)` SQL function (SECURITY INVOKER, exec-checked) so it's atomic.
- [ ] **No new chats in `archived` projects**, enforced in the database by extending the `chats_enforce_filing` trigger. Decide and document whether `completed` projects still accept chats (suggest yes).
- [ ] **Sidebar:** past semesters collapsed by default, with an "Archive" label. Archived projects show a read-only banner, and "New chat in this project" is hidden.
- [ ] `docs/ACCESS_MODEL.md` updated with the archived rule

## Files you'll likely touch
- `src/features/11-admin-console/SemestersAdmin.tsx`, `adminApi.ts`
- `supabase/migrations/<new>_rollover.sql`, `supabase/tests/<new>_rollover_test.sql`
- `src/features/01-chat/Sidebar.tsx`, `sidebarModel.ts`, `ProjectPage.tsx`
- `docs/ACCESS_MODEL.md`, `src/features/13-semester-rollover/SPEC.md`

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
