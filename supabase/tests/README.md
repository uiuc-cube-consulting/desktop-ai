# RLS tests (pgTAP)

```bash
supabase start        # or: supabase db reset  (re-applies migrations + seed)
supabase test db      # or: npm run test:db
```

| File | Covers |
|---|---|
| `001_helpers_test.sql` | helper functions: SECURITY DEFINER/STABLE/search_path, privileges, exec/lead/member logic, past-semester leads, inactive users |
| `010_org_structure_test.sql` | semesters, projects, members, profiles, allowlist, anon |
| `020_chats_test.sql` | chat read rules, filing rules (RLS + trigger), owner-only edits |
| `030_messages_test.sql` | messages follow their chat; only owners write |
| `040_project_notes_test.sql` | notes: read by project access, write by PM/SC/exec |
| `050_chunks_and_match_test.sql` | embeddings + `match_chunks` cannot leak other projects |
| `060_config_and_templates_test.sql` | `app_config`, `prompt_templates` |
| `070_signup_allowlist_test.sql` | allowlist trigger + Auth hook |
| `080_admin_console_test.sql` | pending memberships (exec-only, applied on first sign-in, never block sign-in), PM/SC limits across pending + members, `admin_add_project_member`, `set_current_semester`, keep-one-active-exec |

Every file runs in a transaction and rolls back. The tests use the **fixed IDs from `supabase/seed.sql`** (listed at the top of each file). When you add seed data, append it. Don't change existing IDs.

`pg_temp.login(<uuid>)` acts as that user (`role authenticated` + JWT claims). Use `reset role;` to go back to the superuser.
