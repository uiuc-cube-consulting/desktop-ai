-- Admin console support (issue #1). Execs manage people, projects and roles from the app.
-- Every rule here has pgTAP tests in supabase/tests/080_admin_console_test.sql.
--
-- 1. pending_project_members: put an allowlisted email on a project BEFORE they've signed in.
--    The signup trigger turns it into a real membership on first sign-in, so on launch day
--    people land straight in their project instead of an empty app.
-- 2. PM/SC limits count pending people too, so applying a pending row can't break a limit.
-- 3. admin_add_project_member(): one call that allowlists the email if needed and either adds
--    the member (already signed in) or records them as pending. SECURITY INVOKER: RLS applies.
-- 4. set_current_semester(): switches the current semester atomically.
-- 5. The last active exec can't be demoted or deactivated from the app (no lock-out).

-- ---------------------------------------------------------------------------
-- 1. Pending memberships
-- ---------------------------------------------------------------------------
create table public.pending_project_members (
  email text not null references public.allowed_emails (email) on delete cascade on update cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  role public.project_role not null,
  added_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (email, project_id)
);
create index pending_project_members_project_idx on public.pending_project_members (project_id);

alter table public.pending_project_members enable row level security;
create policy pending_project_members_exec_all on public.pending_project_members
  for all to authenticated using (public.is_exec()) with check (public.is_exec());
revoke all on public.pending_project_members from anon;

-- Someone who has already signed in gets a real membership, never a pending one
-- (a pending row for them would never be applied).
create function public.pending_member_not_signed_up() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.profiles p where p.email = new.email) then
    raise exception '% has already signed in: add them as a project member instead', new.email
      using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger pending_project_members_not_signed_up
  before insert or update on public.pending_project_members
  for each row execute function public.pending_member_not_signed_up();

-- ---------------------------------------------------------------------------
-- 2. Role limits (1 PM, at most 2 SCs) across members AND pending members.
--    SECURITY DEFINER so the count sees every row whatever the caller's RLS.
-- ---------------------------------------------------------------------------
create or replace function public.enforce_sc_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'sc' and (
    (select count(*) from public.project_members m
      where m.project_id = new.project_id and m.role = 'sc' and m.user_id <> new.user_id)
    + (select count(*) from public.pending_project_members pm
      where pm.project_id = new.project_id and pm.role = 'sc')
  ) >= 2 then
    raise exception 'A project can have at most 2 SCs' using errcode = 'check_violation';
  end if;
  if new.role = 'pm' and exists (
    select 1 from public.pending_project_members pm
    where pm.project_id = new.project_id and pm.role = 'pm'
  ) then
    raise exception 'A project can have only 1 PM' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create function public.enforce_pending_role_limits() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'pm' and (
    exists (select 1 from public.project_members m
            where m.project_id = new.project_id and m.role = 'pm')
    or exists (select 1 from public.pending_project_members pm
               where pm.project_id = new.project_id and pm.role = 'pm' and pm.email <> new.email)
  ) then
    raise exception 'A project can have only 1 PM' using errcode = 'check_violation';
  end if;
  if new.role = 'sc' and (
    (select count(*) from public.project_members m
      where m.project_id = new.project_id and m.role = 'sc')
    + (select count(*) from public.pending_project_members pm
      where pm.project_id = new.project_id and pm.role = 'sc' and pm.email <> new.email)
  ) >= 2 then
    raise exception 'A project can have at most 2 SCs' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger pending_project_members_role_limits
  before insert or update on public.pending_project_members
  for each row execute function public.enforce_pending_role_limits();

-- ---------------------------------------------------------------------------
-- Signup: create the profile (as before), then apply any pending memberships.
-- A pending row that can no longer be applied is skipped with a warning; it must never
-- block someone from signing in.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  allow public.allowed_emails;
  pending record;
begin
  select * into allow from public.allowed_emails a where a.email = lower(new.email);
  if not found then
    return new;  -- no profile -> no access
  end if;
  insert into public.profiles (id, email, full_name, is_exec)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    allow.grant_exec
  )
  on conflict (id) do nothing;

  -- Delete first, so the role-limit triggers don't count the row being applied.
  for pending in
    delete from public.pending_project_members pm
    where pm.email = lower(new.email)
    returning pm.project_id, pm.role
  loop
    begin
      insert into public.project_members (project_id, user_id, role)
      values (pending.project_id, new.id, pending.role)
      on conflict (project_id, user_id) do nothing;
    exception when others then
      raise warning 'Skipped pending membership for % on project %: %',
        lower(new.email), pending.project_id, sqlerrm;
    end;
  end loop;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Add someone to a project by email (exec only)
-- ---------------------------------------------------------------------------
create function public.admin_add_project_member(
  p_project_id uuid, p_email text, p_role public.project_role
) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  v_email text := lower(trim(p_email));
  v_user uuid;
begin
  if not public.is_exec() then
    raise exception 'Only execs can manage project members' using errcode = 'insufficient_privilege';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'That doesn''t look like an email address' using errcode = 'invalid_parameter_value';
  end if;

  insert into public.allowed_emails (email, added_by) values (v_email, auth.uid())
  on conflict (email) do nothing;

  select p.id into v_user from public.profiles p where p.email = v_email;
  if v_user is not null then
    insert into public.project_members (project_id, user_id, role)
    values (p_project_id, v_user, p_role)
    on conflict (project_id, user_id) do update set role = excluded.role;
    return 'member';
  end if;

  insert into public.pending_project_members (email, project_id, role)
  values (v_email, p_project_id, p_role)
  on conflict (email, project_id) do update set role = excluded.role;
  return 'pending';
end $$;

-- ---------------------------------------------------------------------------
-- 4. Switch the current semester (exec only), keeping exactly one current.
-- ---------------------------------------------------------------------------
create function public.set_current_semester(p_semester_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_exec() then
    raise exception 'Only execs can change the current semester' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.semesters s where s.id = p_semester_id) then
    raise exception 'Semester not found' using errcode = 'no_data_found';
  end if;
  -- Unset first: semesters_one_current allows only one row with is_current = true.
  update public.semesters set is_current = false where is_current and id <> p_semester_id;
  update public.semesters set is_current = true where id = p_semester_id;
end $$;

revoke execute on function
  public.admin_add_project_member(uuid, text, public.project_role),
  public.set_current_semester(uuid)
  from public, anon;
grant execute on function
  public.admin_add_project_member(uuid, text, public.project_role),
  public.set_current_semester(uuid)
  to authenticated;

-- Trigger functions are never called directly.
revoke execute on function
  public.pending_member_not_signed_up(), public.enforce_pending_role_limits()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Keep at least one active exec (app/API writes only; the dashboard can still fix things).
-- ---------------------------------------------------------------------------
-- SECURITY INVOKER on purpose (like guard_profile_columns): current_user is then the
-- caller's API role. Execs can read every profile, so the count is complete.
create function public.keep_one_active_exec() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if old.is_exec and old.active and not (new.is_exec and new.active) and not exists (
    select 1 from public.profiles p
    where p.is_exec and p.active and p.id <> old.id
  ) then
    raise exception 'CUBE needs at least one active exec. Make someone else an exec first.'
      using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke execute on function public.keep_one_active_exec() from public, anon, authenticated;
create trigger profiles_keep_one_exec before update of is_exec, active on public.profiles
  for each row execute function public.keep_one_active_exec();
