# 11 · Admin console: integration

| File outside this folder | How it's used |
|---|---|
| `src/App.tsx` | `{ kind: 'admin', tab }` view renders `<AdminPage>` |
| `src/features/01-chat/Sidebar.tsx` | "Admin" button in the footer, the collapsed rail and the account menu, only when `access.isExec`; `Selection` has `{ kind: 'admin' }` |
| `src/lib/session.tsx` | `refresh()` after every change, so the sidebar and access update. It now reloads **in the background** (no full-screen loading state), so the Admin page stays open. |
| `src/lib/config.ts` | `parseConfig` is reused to validate `app_config` edits |

**Database** (migration `20261016000001_admin_console.sql`):
- new table `pending_project_members` (exec-only RLS), applied and emptied by `handle_new_user` on first sign-in
- PM/SC limits now count pending people too (`enforce_sc_limit`, `enforce_pending_role_limits`)
- `admin_add_project_member(project, email, role)` and `set_current_semester(id)`: SECURITY INVOKER, exec-only
- `keep_one_active_exec` trigger: the app can't demote or deactivate the last active exec
