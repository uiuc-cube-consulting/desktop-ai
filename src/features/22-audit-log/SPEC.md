# 22 · Audit log

> Status: **Not started** · Issue #12 · Labels: `type: feature`, `area: supabase`, `area: rls/security`, `difficulty: medium`

## Problem
Leads and execs can read across projects. For client trust, execs should be able to answer "who looked at the Acme chats?".

## What to build
Record who viewed which project's chats (and other sensitive reads/writes), visible to execs.

## User story
As an exec, I want a log of who opened which project's chats and notes, so I can answer client or NDA questions.

## Acceptance criteria
- [ ] `audit_log` table: `id, actor_id, action, project_id, target_type, target_id, created_at`
- [ ] Insert-only for users (RLS: insert where `actor_id = auth.uid()`); read for execs only; no update/delete
- [ ] The app logs: open chat, open project info, export (if issue 19 exists), membership changes (by trigger, server-side)
- [ ] Exec page with filters (project, person, date range)
- [ ] Document clearly that client-side view logging is best-effort (a modified client could skip it); membership/config changes are logged by triggers and can't be skipped

## Files you'll likely touch
- `supabase/migrations/<new>_audit_log.sql`
- `supabase/tests/<new>_audit_log_test.sql`
- `src/features/22-audit-log/*`
- `src/features/01-chat/ChatView.tsx, src/features/04-project-notes/ProjectInfo.tsx` (log calls)

## Data model changes
New table, triggers on `project_members`, `profiles` (exec/active), `app_config`, `allowed_emails`.

## Access-rule implications
Users must not be able to read others' log entries or forge `actor_id`.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
pgTAP: non-exec can't select; can't insert with another actor_id; can't update/delete; triggers write entries.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Debounce view logging (don't log every re-render)
- Retention policy: decide how long to keep logs

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
