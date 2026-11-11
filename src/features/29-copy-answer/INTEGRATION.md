# 29 · Copy answer: integration

## Exports

- `copyText(markdown: string, sources?: Source[]): string` from `copyText.ts`
- `CopyAnswerButton` (props: `text`, `sources`, `className?`) from `CopyAnswerButton.tsx`

## Imports

- `Source` from `src/lib/types.ts`
- `Button` from `src/components/ui/button`, `cn` from `src/lib/utils`

## Files changed outside this folder

- `src/features/01-chat/MessageList.tsx`: imports `CopyAnswerButton` and renders a footer row on every saved assistant answer: Copy, then (on the last answer only) whatever `lastAssistantFooter` holds.
- `src/features/01-chat/ChatView.tsx`: `lastAssistantFooter` now passes just its items (Regenerate, tokens/s) as a fragment; the row wrapper moved into `MessageList`.

## Keep in sync

- The citation regex in `copyText.ts` is copied from `linkCitations` in `src/components/Markdown.tsx` (1–2 digit numbers, not `[n](url)`, footnote definitions `[n]: …` left alone). If one changes, change the other.
- The stopped marker regex matches `useChat.ts`, which saves a stopped answer as `` `${text}\n\n_(stopped)_` ``.