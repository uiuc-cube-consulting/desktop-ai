-- Access helpers used by every RLS policy. See docs/ACCESS_MODEL.md.
--
-- Rules for these functions (do not relax without a pgTAP test):
-- * SECURITY DEFINER so policies can look at memberships without recursive RLS checks.
-- * `set search_path = ''` and fully-qualified names, so nobody can shadow a table.
-- * They only ever answer a yes/no question about the *calling* user (auth.uid()).
--   They take no user id argument, so they can't be used to probe someone else's access,
--   and they return a boolean, so they can't leak rows from the tables they read.
-- * STABLE so Postgres can cache the answer within one statement.
-- * Inactive profiles (profiles.active = false) get nothing.

create function public.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.active
  );
$$;

create function public.is_exec() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.active and p.is_exec
  );
$$;

create function public.is_project_member(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.project_members m
    join public.profiles p on p.id = m.user_id
    where m.project_id = p_project_id and m.user_id = auth.uid() and p.active
  );
$$;

-- PM or SC on this specific project (any semester). Grants note-writing on that project.
create function public.is_project_lead(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.project_members m
    join public.profiles p on p.id = m.user_id
    where m.project_id = p_project_id and m.user_id = auth.uid() and p.active
      and m.role in ('pm', 'sc')
  );
$$;

-- PM or SC on ANY project in the CURRENT semester. Grants browse (read) access to everything.
-- Being a lead in a past semester only does NOT count.
create function public.is_lead() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.project_members m
    join public.projects pr on pr.id = m.project_id
    join public.semesters s on s.id = pr.semester_id
    join public.profiles p on p.id = m.user_id
    where m.user_id = auth.uid() and p.active and m.role in ('pm', 'sc') and s.is_current
  );
$$;

create function public.can_read_project(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_exec() or public.is_lead() or public.is_project_member(p_project_id);
$$;

create function public.can_write_project_notes(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_exec() or public.is_project_lead(p_project_id);
$$;

-- Only signed-in users may call these. anon (the key shipped in the app) gets nothing.
revoke execute on function
  public.is_active_user(), public.is_exec(), public.is_project_member(uuid),
  public.is_project_lead(uuid), public.is_lead(), public.can_read_project(uuid),
  public.can_write_project_notes(uuid)
  from public, anon;
grant execute on function
  public.is_active_user(), public.is_exec(), public.is_project_member(uuid),
  public.is_project_lead(uuid), public.is_lead(), public.can_read_project(uuid),
  public.can_write_project_notes(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Chat filing rule, enforced in the database (not just the UI, not just RLS):
-- a non-exec chat must be filed into a project its OWNER is a member of.
-- Checks the owner (not the caller), so it also holds for admin/service-role writes.
-- ---------------------------------------------------------------------------
create function public.enforce_chat_filing() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owner_is_exec boolean;
begin
  select p.is_exec into owner_is_exec from public.profiles p where p.id = new.owner_id;

  if coalesce(owner_is_exec, false) then
    return new;  -- execs may file anywhere, including cross-project (null)
  end if;

  if new.project_id is null then
    raise exception 'Only execs can create cross-project chats' using errcode = 'check_violation';
  end if;

  if not exists (
    select 1 from public.project_members m
    where m.project_id = new.project_id and m.user_id = new.owner_id
  ) then
    raise exception 'Chats must be filed into one of your own projects' using errcode = 'check_violation';
  end if;

  return new;
end $$;

create trigger chats_enforce_filing
  before insert or update of project_id, owner_id on public.chats
  for each row execute function public.enforce_chat_filing();

-- Non-execs can't flip their own is_exec / active / email (column guard on top of RLS).
-- SECURITY INVOKER on purpose: current_user is then the API role of the caller.
create function public.guard_profile_columns() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;  -- migrations, dashboard, service role
  end if;
  if (new.is_exec is distinct from old.is_exec
      or new.active is distinct from old.active
      or new.email is distinct from old.email
      or new.id is distinct from old.id)
     and not public.is_exec() then
    raise exception 'Only execs can change exec/active/email' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_columns();
