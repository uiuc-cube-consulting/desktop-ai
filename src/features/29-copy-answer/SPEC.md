# 29 · Copy answer

> Status: **In progress** (@tvisham) · Issue #28 · Labels: `type: feature`, `area: chat`, `area: ui`, `difficulty: easy`, `good first feature`

## Problem
People paste answers into emails and decks. Selecting a long markdown answer by hand is fiddly, and the copy picks up stray `[1]` markers that mean nothing outside the app.

## What to build
A **Copy** button on every assistant answer that copies clean text, with the sources listed at the end.

## User story
As a consultant, I want to copy an answer into a client email draft without cleaning it up by hand.

## Acceptance criteria
- [X] **Copy** next to **Regenerate** on every assistant message (not just the last one)
- [X] Copies the markdown with citation markers removed (`[1]`, `[1, 3]` → nothing) and a `Sources:` list (title, plus link for Drive files) appended
- [X] A brief "Copied" confirmation, the same as the code-block copy button in `src/components/Markdown.tsx`
- [X] The text transform is a pure function with a Vitest test (grouped citations, no sources, a Drive source with a link)

## Files you'll likely touch
- `src/features/29-copy-answer/copyText.ts` (+ test)
- `src/features/01-chat/MessageList.tsx`

## Data model changes
None.

## Access-rule implications
None: it copies text the user can already see.

## Test expectations
Vitest for the transform. UI: screenshot of the button and the "Copied" state at 1280×800.

Always: `npm run typecheck && npm run lint && npm test`.

## Gotchas
- Reuse the citation regex from `linkCitations` (`src/components/Markdown.tsx`) so copy and display agree on what a citation is.
- Copy only the answer, not the "(stopped)" marker or warning banners.

## Read first
- [docs/UI_GUIDELINES.md](../../../docs/UI_GUIDELINES.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)

## What's left

Nothing for this feature. Possible follow-ups:
- Share one citation regex between `linkCitations` and `copyText` (it's copied for now).
- An "answer actions" row (copy, export, feedback) if #23 lands next to it.