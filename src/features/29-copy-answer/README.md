# 29 · Copy answer

A **Copy** button under every saved assistant answer copies it as clean text for emails and decks:

- Citation markers (`[1]`, `[1, 3]`, `[1][2]`) are removed, along with the space before them.
- A `Sources:` list is appended: one line per source, with a link for Drive files and the title only for notes and chats.
- The `_(stopped)_` marker on a stopped answer is left out.
- Code (inline and fenced) is copied as-is, even if it contains things like `arr[1]`.

The button shows "Copied" for 1.5 seconds, like the code-block copy button. It appears for everyone who can see the chat, including read-only viewers, since it only copies text they can already see. Regenerate stays owner-only.

## Files

- `copyText.ts`: the pure transform (`copyText(markdown, sources)`)
- `copyText.test.ts`: Vitest tests for the transform
- `CopyAnswerButton.tsx`: the button

## Test it

Unit tests:

    npx vitest run src/features/29-copy-answer

In the app:

1. Sign in as `pm.acme@cube.test` / `password123` and open **Acme Retail Expansion → Project info** once.
2. In an Acme chat, ask "How many stores does Acme want to open, and by when?", then a second question.
3. Copy shows under both answers; Regenerate only under the last.
4. Click Copy and paste into a plain text editor: no `[1]` markers, and a `Sources:` list at the end.
5. Sign in as `c1.acme@cube.test` and open the PM's chat: Copy shows, Regenerate doesn't.