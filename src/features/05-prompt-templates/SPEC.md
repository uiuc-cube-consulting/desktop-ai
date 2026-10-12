# 05 · Prompt templates: spec

## Problem
Good consulting prompts are reusable, but people retype them.

## Goal
One keystroke to a vetted template, with a form for the blanks.

## Scope (built)
- `/` at the start of the composer opens the menu. Text after the slash filters by title or description. Esc closes.
- Placeholders: `{{name}}` (letters, digits, space, `_`, `-`). Unique, in order of appearance. Names like notes/points/context/details get a textarea.
- Unfilled placeholders stay visible as `{{name}}`.
- Starter templates: meeting notes → action items, client email draft, market sizing outline, competitive analysis / SWOT, slide deck outline.

## Data model
`prompt_templates` (scope `global` | `project`).

## What's left
Creating, editing and sharing templates in the app, plus more templates: team issue "Prompt/skill library editor". Until then, execs add rows in the Supabase dashboard.
