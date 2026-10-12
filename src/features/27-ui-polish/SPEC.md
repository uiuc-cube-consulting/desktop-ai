# 27 · UI polish: dark-mode toggle + audit, keyboard shortcuts, motion

> Status: **Not started** · Issue #17 · Labels: `type: feature`, `area: ui`, `difficulty: easy`, `good first issue`

## Problem
Small things make a daily tool pleasant.

## Already done (design-system PR)
The design pass shipped tokens with a **dark theme that follows the OS**, skeleton loaders, and empty/error/read-only states on every screen, plus a component library and UI gallery. See [docs/UI_GUIDELINES.md](../../../docs/UI_GUIDELINES.md). This issue covers only what's left.

## What to build
A manual light/dark/system toggle with a full dark-mode audit, keyboard shortcuts, and a little motion polish.

## User story
As a heavy user, I want ⌘N for a new chat, ⌘K to jump to a project, and a dark theme at night.

## Acceptance criteria
- [ ] Theme toggle in Settings (System / Light / Dark) that sets `data-theme` on `<html>` and remembers it per laptop. `tokens.css` already switches on `[data-theme]`, and the UI gallery has a working example.
- [ ] Dark-mode audit: screenshot every screen in dark mode, fix anything low-contrast (check AA with the token pairs), and add any missing dark token values to `src/styles/tokens.css` only
- [ ] Shortcuts: ⌘/Ctrl+N new chat, ⌘/Ctrl+K quick switcher (projects + chats, built on the existing `Command` component), ⌘/Ctrl+, settings, and a `?` overlay listing them. (Esc already closes dialogs and the template menu.)
- [ ] Motion polish: subtle enter animations for messages and source cards, sidebar collapse transition, no layout jumps while streaming; respect `prefers-reduced-motion` (already global in `index.css`)

## Files you'll likely touch
- `src/styles/tokens.css` (dark values only)
- `src/features/06-setup-and-models/SettingsPage.tsx` (toggle)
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
- Tailwind v4: dark mode is configured in CSS (`@custom-variant dark` in `src/index.css`), not tailwind.config.js. Prefer fixing tokens over adding `dark:` classes.
- Use only tokens; `npm run lint` rejects raw colors outside `tokens.css`.

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
