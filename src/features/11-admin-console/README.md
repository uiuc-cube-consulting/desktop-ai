# 11 · Admin console

An exec-only **Admin** page (sidebar footer → Admin) for running CUBE without the Supabase dashboard:

- **Projects & teams:** create and edit projects (name, client, description, semester, status), paste the project's Google Drive folder link, and choose who's on the team. People can be added **by email before they've ever signed in**: they're allowlisted and join the project automatically on first sign-in.
- **People:** let people sign in (paste many emails at once), make or remove execs, deactivate and reactivate accounts, remove invites.
- **Semesters:** create, edit dates, make one current.
- **App settings:** the `app_config` values every laptop reads (models, memory cut-off, sources per answer, minimum app version), validated with the same rules the app uses to read them.

The database enforces all of this. Writes go through the normal anon client, and RLS plus the functions in `supabase/migrations/20261016000001_admin_console.sql` reject non-execs. Hiding the page is only a convenience.

```
11-admin-console/
  AdminPage.tsx        page shell + tabs (shows "Only execs" to anyone else)
  ProjectsAdmin.tsx    project list, project form (Drive link), TeamPanel
  PeopleAdmin.tsx      allowlist + profiles in one list
  SemestersAdmin.tsx   semesters, "Make current"
  ConfigAdmin.tsx      app_config editor
  adminApi.ts          every Supabase read/write
  adminHelpers.ts      Drive URL → folder ID, email lists, config validation, friendly DB errors (+ test)
  useLoad.ts           tiny load/reload hook
```

**Run:** sign in as `exec@cube.test` → **Admin** in the sidebar footer.
**Test:** `npx vitest run src/features/11-admin-console`. Permissions: `supabase/tests/080_admin_console_test.sql` (plus `010_org_structure_test.sql` for the underlying tables).
