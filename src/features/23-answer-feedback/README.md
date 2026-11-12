# 23 · Answer feedback (thumbs up/down)

Every assistant answer can be rated 👍 or 👎, with an optional comment on a 👎. Ratings are stored per person in Supabase so the team, and later the retrieval eval ([#14](https://github.com/uiuc-cube-consulting/desktop-ai/issues/14)), can see which answers were wrong.

## What you see

- **Latest answer:** 👍 and 👎 are always visible in the footer, next to Regenerate (Regenerate is the chat owner's only).
- **Older answers:** the same buttons appear only when you hover the answer (or Tab to them). They float over the gap between answers, so they never add height or move the page.
- **Click a thumb** to rate. Click the other thumb to change your mind. Click the selected thumb again to remove your rating (the row is deleted, comment included).
- **Comment (👎 only, optional, up to 2,000 characters):** "Add a comment (optional)" opens a box. On the latest answer an existing comment is shown with Edit / Remove. On older answers the hover row shows "Edit comment" instead, and clearing the box and saving removes it. Switching to 👍 clears the comment, because a "good answer" shouldn't carry a complaint.
- **Selected state** is a filled grey thumb (`aria-pressed` for screen readers). The unselected thumb is an outline.

## Who can rate

Anyone who can **read** the chat: its owner, teammates, PMs and Supervising Consultants browsing the project, and execs. You only ever write your own rating. The database enforces this (see below); the UI just mirrors it. Execs can read everyone's ratings in the database, but the app only ever loads and shows *your own* (`listMyFeedback` filters by `user_id`).

## When something goes wrong

| What happens | What you see |
|---|---|
| A save fails (offline, timeout) | The thumb snaps back to your last saved rating, with "Couldn't save your rating. Check your connection and try again." and a **Try again** button. A comment you typed stays in the box. |
| The database refuses (your access was removed, or you were deactivated) | The thumb snaps back and the thumbs lock: "You can no longer rate this answer." There is no retry. |
| Your rating can't be loaded | The thumbs are disabled with "Couldn't load your rating." and **Try again**. |
| You click again while a save is running | Ignored. This also makes out-of-order responses impossible. |
| You leave the chat mid-save | The late result is dropped; nothing is updated after the answer is gone. |

## How it works

```
23-answer-feedback/
  feedbackModel.ts       pure rules: what a click means (set / flip / clear), comment limits
  feedbackApi.ts         the three database calls (list mine, upsert, delete) + FeedbackError (denied | failed)
  useMessageFeedback.ts  per-answer state: optimistic update, rollback, retry, "locked"
  FeedbackButtons.tsx    the buttons, comment box and messages (display only, no database)
  AnswerFeedback.tsx     joins the hook to the buttons
```

## Database

Table `message_feedback`, added by `supabase/migrations/20261111000001_message_feedback.sql`:

| Column | Notes |
|---|---|
| `message_id` | → `messages`, **on delete cascade** (regenerating an answer deletes its ratings) |
| `user_id` | → `profiles`, defaults to `auth.uid()`, on delete cascade |
| `rating` | `smallint`, only `-1` or `1` |
| `comment` | `text`, at most 2,000 characters, nullable |
| `created_at` | |

Primary key `(message_id, user_id)`: one rating per person per answer, so changing it is an upsert and can never create a duplicate.

Row-level security (the real access rules):

| Action | Allowed when |
|---|---|
| select | it's your own row (and you're active), **or** you're an exec |
| insert | `user_id` is you, you're active, and the message is an **assistant** message you can read |
| update | it's your own row (same check as insert) |
| delete | it's your own row |

Ratings don't affect retrieval or indexing, and comments are never embedded.

## Test

```
npx vitest run src/features/23-answer-feedback src/features/01-chat/MessageList.test.tsx
npm run test:db        # includes supabase/tests/090_message_feedback_test.sql
```

`npm run test:db` assumes the seed data. If you've been using the app, run `supabase db reset` first; ratings, chat messages and chunks you created make count-based checks in several test files fail.
