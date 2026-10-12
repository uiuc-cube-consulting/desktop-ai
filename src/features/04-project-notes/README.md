# 04 · Project notes ("Project info")

A "Project info" tab on every project page for listing, creating, editing and deleting notes by category (overview, client context, scope, decisions, contacts, other). PMs and SCs on the project, and execs, can edit. Everyone else who can see the project reads. Saving a note re-embeds it so the assistant can use it right away. Opening the tab as a lead also embeds any notes added outside the app.

```
04-project-notes/
  notesApi.ts          list / save / delete, categories, grouping (+ test)
  ProjectInfo.tsx      the tab: list by category, textarea editor, markdown preview
```

**Run:** sign in as `pm.acme@cube.test`, click "Acme Retail Expansion" → Project info.
**Test:** `npx vitest run src/features/04-project-notes`. Permissions: `supabase/tests/040_project_notes_test.sql`.
