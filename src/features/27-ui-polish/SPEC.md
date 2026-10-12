# 27 · UI polish: dark mode, shortcuts, empty & loading states

> Status: **Not started** · Issue #17 · Labels: `type: feature`, `area: ui`, `difficulty: easy`, `good first issue`

## Problem
Small things make a daily tool pleasant.

## What to build
Dark mode (follow the OS), keyboard shortcuts, and better empty and loading states.

## User story
As a heavy user, I want ⌘N for a new chat, ⌘K to jump to a project, and a dark theme at night.

## Acceptance criteria
- [ ] Dark mode via Tailwind `dark:` variants following `prefers-color-scheme`; sidebar, chat, notes, modals, source cards all readable
- [ ] Shortcuts: ⌘/Ctrl+N new chat, ⌘/Ctrl+K quick switcher (projects + chats), Esc closes dialogs, ⌘/Ctrl+, settings; a `?` overlay listing them
- [ ] Skeleton loaders for chat history and notes instead of spinners
- [ ] Empty states for: no projects, project with no chats, no notes (lead vs consultant wording)
- [ ] No layout jumps while streaming

## Files you'll likely touch
- `src/index.css`
- `src/lib/ui.tsx`
- `src/App.tsx`
- `src/features/01-chat/*`
- `src/features/04-project-notes/*`
- `src/features/27-ui-polish/*`

## Data model changes
None.

## Access-rule implications
None.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
Vitest for any shortcut-matching helper; screenshots (light + dark) in the PR.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Tailwind v4: dark mode is configured in CSS (`@custom-variant dark`), not tailwind.config.js

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
