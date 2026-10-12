-- Row-level security. The app ships with the anon key only, so THIS FILE IS THE SECURITY BOUNDARY.
-- Every policy here has a matching pgTAP test in supabase/tests/. Never weaken one without a test.
-- Plain-English version: docs/ACCESS_MODEL.md.

-- anon (signed-out) gets nothing at all.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon;
alter default privileges in schema public revoke all on sequences from anon;

alter table public.allowed_emails enable row level security;
alter table public.profiles enable row level security;
alter table public.semesters enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_notes enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;
alter table public.prompt_templates enable row level security;
alter table public.app_config enable row level security;

-- ---------------------------------------------------------------------------
-- allowed_emails: execs only
-- ---------------------------------------------------------------------------
create policy allowed_emails_exec_all on public.allowed_emails
  for all to authenticated using (public.is_exec()) with check (public.is_exec());

-- ---------------------------------------------------------------------------
-- profiles: everyone active can see the member directory (names/emails of org members);
-- you can edit your own name; execs can edit anyone (exec flag, active).
-- ---------------------------------------------------------------------------
create policy profiles_select on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_active_user());
create policy profiles_update_self on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_update_exec on public.profiles
  for update to authenticated using (public.is_exec()) with check (public.is_exec());
-- No insert policy: profiles are created only by the signup trigger.
-- No delete policy: deactivate (active = false) instead.

-- ---------------------------------------------------------------------------
-- semesters, projects, project_members: execs manage; reads follow project access.
-- ---------------------------------------------------------------------------
create policy semesters_select on public.semesters
  for select to authenticated using (public.is_active_user());
create policy semesters_exec_write on public.semesters
  for all to authenticated using (public.is_exec()) with check (public.is_exec());

create policy projects_select on public.projects
  for select to authenticated using (public.can_read_project(id));
create policy projects_exec_write on public.projects
  for all to authenticated using (public.is_exec()) with check (public.is_exec());

create policy project_members_select on public.project_members
  for select to authenticated using (public.can_read_project(project_id));
create policy project_members_exec_write on public.project_members
  for all to authenticated using (public.is_exec()) with check (public.is_exec());

-- ---------------------------------------------------------------------------
-- project_notes: read = project access; write = exec or PM/SC on that project.
-- ---------------------------------------------------------------------------
create policy project_notes_select on public.project_notes
  for select to authenticated using (public.can_read_project(project_id));
create policy project_notes_insert on public.project_notes
  for insert to authenticated
  with check (public.can_write_project_notes(project_id) and created_by = auth.uid());
create policy project_notes_update on public.project_notes
  for update to authenticated
  using (public.can_write_project_notes(project_id))
  with check (public.can_write_project_notes(project_id));
create policy project_notes_delete on public.project_notes
  for delete to authenticated using (public.can_write_project_notes(project_id));

-- ---------------------------------------------------------------------------
-- chats
--   read:   project access (cross-project chats: execs only), plus your own chats
--   insert: you are the owner, and either exec (any project or cross-project)
--           or a member of the project (PM/SC/consultant alike)
--   update/delete: owner only. Execs can READ others' chats but not change them.
-- (The enforce_chat_filing trigger re-checks the filing rule independently of RLS.)
-- ---------------------------------------------------------------------------
create policy chats_select on public.chats
  for select to authenticated using (
    (owner_id = auth.uid() and public.is_active_user())
    or (project_id is null and public.is_exec())
    or (project_id is not null and public.can_read_project(project_id))
  );
create policy chats_insert on public.chats
  for insert to authenticated with check (
    owner_id = auth.uid()
    and public.is_active_user()
    and (
      (project_id is null and public.is_exec())
      or (project_id is not null and (public.is_exec() or public.is_project_member(project_id)))
    )
  );
create policy chats_update on public.chats
  for update to authenticated
  using (owner_id = auth.uid() and public.is_active_user())
  with check (
    owner_id = auth.uid()
    and (
      (project_id is null and public.is_exec())
      or (project_id is not null and (public.is_exec() or public.is_project_member(project_id)))
    )
  );
create policy chats_delete on public.chats
  for delete to authenticated using (owner_id = auth.uid() and public.is_active_user());

-- ---------------------------------------------------------------------------
-- messages: visible if the chat is visible; writable only in your own chats.
-- (The subquery on chats runs with the caller's RLS, so it inherits chats_select.)
-- ---------------------------------------------------------------------------
create policy messages_select on public.messages
  for select to authenticated using (
    exists (select 1 from public.chats c where c.id = chat_id)
  );
create policy messages_insert on public.messages
  for insert to authenticated with check (
    exists (select 1 from public.chats c where c.id = chat_id and c.owner_id = auth.uid())
    and public.is_active_user()
  );
create policy messages_update on public.messages
  for update to authenticated
  using (exists (select 1 from public.chats c where c.id = chat_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.chats c where c.id = chat_id and c.owner_id = auth.uid()));
create policy messages_delete on public.messages
  for delete to authenticated using (
    exists (select 1 from public.chats c where c.id = chat_id and c.owner_id = auth.uid())
  );

-- ---------------------------------------------------------------------------
-- prompt_templates
--   read:   global -> any active user; project -> project access
--   write:  global -> execs; project -> exec or PM/SC on that project
--   edit/delete: the creator (if they can still write that scope) or an exec
-- ---------------------------------------------------------------------------
create policy prompt_templates_select on public.prompt_templates
  for select to authenticated using (
    (scope = 'global' and public.is_active_user())
    or (scope = 'project' and public.can_read_project(project_id))
  );
create policy prompt_templates_insert on public.prompt_templates
  for insert to authenticated with check (
    created_by = auth.uid() and (
      (scope = 'global' and public.is_exec())
      or (scope = 'project' and public.can_write_project_notes(project_id))
    )
  );
create policy prompt_templates_update on public.prompt_templates
  for update to authenticated
  using (public.is_exec() or (created_by = auth.uid() and scope = 'project' and public.can_write_project_notes(project_id)))
  with check (
    (scope = 'global' and public.is_exec())
    or (scope = 'project' and public.can_write_project_notes(project_id))
  );
create policy prompt_templates_delete on public.prompt_templates
  for delete to authenticated using (
    public.is_exec() or (created_by = auth.uid() and scope = 'project' and public.can_write_project_notes(project_id))
  );

-- ---------------------------------------------------------------------------
-- app_config: every active user reads; execs write.
-- ---------------------------------------------------------------------------
create policy app_config_select on public.app_config
  for select to authenticated using (public.is_active_user());
create policy app_config_exec_write on public.app_config
  for all to authenticated using (public.is_exec()) with check (public.is_exec());
