# 23 · Answer feedback (thumbs up/down)

> Status: **Not started** · Issue #13 · Labels: `type: feature`, `area: chat`, `area: rag`, `difficulty: easy`, `good first issue`

## Problem
We have no signal on answer quality, and bad answers currently get indexed and can resurface.

## What to build
Thumbs up / thumbs down (with optional comment) on assistant answers, stored for retrieval evaluation.

## User story
As a consultant, I want to mark an answer as wrong so the team (and the retrieval eval) knows.

## Acceptance criteria
- [ ] 👍 / 👎 buttons under each assistant message (next to Regenerate), with an optional comment on 👎
- [ ] `message_feedback (message_id, user_id, rating smallint check in (-1,1), comment, created_at)`, PK `(message_id, user_id)`
- [ ] RLS: insert/update/delete your own feedback, only on messages you can read; read: your own + execs
- [ ] Your current rating is shown highlighted when you revisit the chat

## Files you'll likely touch
- `supabase/migrations/<new>_message_feedback.sql`
- `supabase/tests/<new>_message_feedback_test.sql`
- `src/features/23-answer-feedback/*`
- `src/features/01-chat/MessageList.tsx`
- `src/lib/database.types.ts` (regenerate)

## Data model changes
New table above.

## Access-rule implications
Users can rate any message they can read, but only write their own row.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
pgTAP: can't rate a message you can't read; can't edit someone else's rating; exec can read all. Vitest if you add helpers.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Use upsert on `(message_id, user_id)`
- Remember `npm run db:types` after the migration

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
