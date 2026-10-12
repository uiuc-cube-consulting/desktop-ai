# 17 · Prompt/skill library editor

> Status: **Not started** · Issue #7 · Labels: `type: feature`, `area: ui`, `difficulty: easy`, `difficulty: medium`

## Problem
Templates can only be added in the Supabase dashboard today.

## What to build
Create, edit, preview and share prompt templates in the app (global for execs, per-project for PMs/SCs), and add more consulting templates.

## User story
As a PM, I want to save our team's weekly-update prompt as a project template so everyone on the project can use it with `/`.

## Acceptance criteria
- [ ] "Manage templates" link in the template menu, shown when the user can write some template scope
- [ ] Form: title, description, body with live placeholder detection (reuse `extractPlaceholders`) and a preview of the fill form
- [ ] Scope picker: Global (execs only) or a project the user leads
- [ ] Edit/delete permissions match RLS (creator who still leads the project, or exec)
- [ ] Add at least 5 more templates via a migration: e.g. interview guide, executive summary, issue tree, survey questions, recommendation memo

## Files you'll likely touch
- `src/features/17-prompt-library-editor/*` (new)
- `src/features/05-prompt-templates/TemplatePicker.tsx, templatesApi.ts`
- `supabase/migrations/<new>_more_templates.sql`

## Data model changes
New template rows only. RLS already covers it (see `prompt_templates_*` policies).

## Access-rule implications
Already tested in `060_config_and_templates_test.sql`; extend tests if you change policies.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
Vitest for form validation helpers. Run `npm run test:db` after adding the migration.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Placeholder names allow letters, digits, space, `_` and `-` only
- `created_by` must be the current user on insert (RLS checks it)

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
