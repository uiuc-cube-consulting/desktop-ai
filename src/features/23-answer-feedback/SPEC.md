# 23 · Answer feedback (thumbs up/down)

> Status: **Built**. See README.md and INTEGRATION.md · Issue #13 · Labels: `type: feature`, `area: chat`, `area: rag`, `difficulty: easy`, `good first issue`

## Problem
We have no signal on answer quality, and bad answers currently get indexed and can resurface.

## What to build
Thumbs up / thumbs down (with optional comment) on assistant answers, stored for retrieval evaluation.

## User story
As a consultant, I want to mark an answer as wrong so the team (and the retrieval eval) knows.

## Acceptance criteria
- [x] 👍 / 👎 buttons under each assistant message (next to Regenerate), with an optional comment on 👎. *Always visible on the latest answer; on older answers they appear on hover, so a long chat isn't covered in icons.*
- [x] `message_feedback (message_id, user_id, rating smallint check in (-1,1), comment, created_at)`, PK `(message_id, user_id)`. *Also: comment limited to 2,000 characters; rows are deleted with their message or user.*
- [x] RLS: insert/update/delete your own feedback, only on messages you can read; read: your own + execs. *Only assistant messages can be rated. Delete is limited to your own row and does not re-check that you can still read the message, so you can always take your rating back.*
- [x] Your current rating is shown highlighted when you revisit the chat. *Execs can read everyone's ratings in the database, but the app shows only your own.*

## What's left

Not part of this issue, and not done:
- **Use the ratings.** Nothing reads them yet: down-ranking 👎 answers in retrieval, an exec view of ratings, and feeding them into the retrieval eval ([#14](https://github.com/uiuc-cube-consulting/desktop-ai/issues/14)).
- **Load ratings in one query.** Each older answer asks for its own rating, so a chat with 30 answers makes 30 small requests when it opens. `listMyFeedback` already takes a list of ids, so one request per chat is a small follow-up.
- **Comments on 👍** are not offered in the app, though the database allows them.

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
