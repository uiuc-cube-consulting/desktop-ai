# 23 · Answer feedback: integration

**Exports** (used by `01-chat`): `AnswerFeedback` (the buttons for one answer), `bindFeedbackApi(client)` (the three database calls bound to a Supabase client). The other files are internal.

**Imports:** `@/lib/database.types` (types only), `@supabase/supabase-js` (types only; the client itself is passed in), and the shared `Button`, `Textarea`, `CollapsibleText`, `Notice` and `cn` from `src/components` and `src/lib`. It doesn't import from any other feature.

## Files outside this folder that change

| File | How it's used |
|---|---|
| `src/features/01-chat/ChatView.tsx` | creates `feedbackApi = bindFeedbackApi(supabase)` and renders `AnswerFeedback` for every assistant answer: always-visible in the latest answer's footer (with Regenerate and tokens/s for the owner only), hover-only for older ones via `olderAnswerFooter` |
| `src/features/01-chat/MessageList.tsx` | new `olderAnswerFooter` prop (a footer for every assistant answer except the last); each answer is a `group/answer` so the hover row can react to it |
| `src/features/01-chat/MessageList.test.tsx` | new: the latest/older footer split |
| `src/dev/LongContent.tsx` | a `feedback` specimen (a 👎 with a 2,000-character comment) in the long-content gallery, so the layout is checked at 1280×800 |
| `src/lib/database.types.ts` | regenerated with `npm run db:types` (adds `message_feedback`) |
| `supabase/migrations/20261111000001_message_feedback.sql` | the table, row-level security and policies |
| `supabase/tests/090_message_feedback_test.sql` | pgTAP: allowed and denied cases for every role, edit, flip-flop, remove, read rules, cascade |
| `docs/PRIVACY.md` | free-text feedback comments are now stored in Supabase |
| `docs/DECISIONS.md` | the choices below |

**Database:** one new table, `message_feedback` (see the README for columns and policies). **Access rules:** new. You can rate any assistant message you can read and write only your own row; execs can read all rows. **Privacy:** comments are stored in Supabase and are not embedded or sent to any AI ([PRIVACY.md](../../../docs/PRIVACY.md)).