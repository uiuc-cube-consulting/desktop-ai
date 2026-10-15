# 11 · Admin console for execs

> Status: **Built** (v1.0). See README.md and INTEGRATION.md. The checklist below is the original spec, all done. · Issue #1 · Labels: `type: feature`, `area: ui`, `area: supabase`, `difficulty: medium`, `priority: high`

## Problem
Today every org change (adding a member, starting a project, linking a Drive folder) means an exec writing SQL in the Supabase dashboard (SETUP.md Part B §3). That's error-prone and doesn't scale to a whole semester of onboarding.

## What to build
An in-app Admin area, visible only to execs, to manage the sign-up allowlist, semesters, projects, members and their roles, each project's Drive folder link, and `app_config`.

## User story
As an exec, I want to add new members, create this semester's projects, assign PM/SC/consultants, and paste each project's Drive folder link, all inside the app, so that onboarding takes minutes and needs no SQL.

## Acceptance criteria
- [x] "Admin" entry in the sidebar footer, shown only when `access.isExec`
- [x] Allowlist: list, add (lower-cased, validated), and remove emails; toggle `grant_exec`
- [x] People: list profiles with exec/active flags; toggle `is_exec` and `active` (with a confirm for demoting yourself)
- [x] Semesters: create, edit dates, set current (handles the one-current constraint by unsetting the old one first, in one RPC or two ordered calls)
- [x] Projects: create/edit name, client, description, status, semester; paste a Drive folder **URL** and store the extracted folder ID
- [x] Members: add/remove people on a project and change roles; show the DB's error nicely when adding a 2nd PM or 3rd SC
- [x] App config: edit known keys with validation (model tags, numbers, version); show the current value and what it does
- [x] All writes go through the normal anon client: RLS already restricts these tables to execs. No service-role key.
- [x] SETUP.md Part B §3 updated to point at the console instead of SQL

## Files you'll likely touch
- `src/features/11-admin-console/*` (new: AdminPage.tsx, adminApi.ts, driveUrl.ts + tests)
- `src/App.tsx` (route/view for Admin)
- `src/features/01-chat/Sidebar.tsx` (footer link)
- `src/lib/session.tsx` (call `refresh()` after membership changes)
- `SETUP.md`

## Data model changes
None required: execs already have full write access through RLS (`*_exec_write` policies). Optional: a `set_current_semester(id)` SQL function (SECURITY INVOKER) so switching the current semester is atomic. If you add it, add a pgTAP test that non-execs can't call it successfully.

## Access-rule implications
Exec-only UI, but **don't rely on hiding the UI**: the DB already rejects non-exec writes. Make sure errors from RLS (code `42501`) show as a friendly "Only execs can do this" message.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
Vitest for pure helpers: Drive URL → folder ID parsing (folders/<id>, `?id=`, shared-drive URLs, invalid input), email normalisation, config value validation (reuse `parseConfig`). pgTAP only if you add SQL functions.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- A Drive folder URL looks like `https://drive.google.com/drive/folders/<ID>?usp=sharing`; store only `<ID>`
- Adding a member requires their profile to exist, i.e. they've signed in once. Show allowlisted-but-not-yet-signed-in people separately
- Changing `embed_model` to a non-768-dim model breaks retrieval. Warn in the UI (see docs/RELEASING.md)
- `semesters_one_current` is a unique partial index: set the old current to false before setting the new one

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
