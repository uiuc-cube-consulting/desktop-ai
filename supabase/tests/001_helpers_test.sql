begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Seeded people (supabase/seed.sql)
\set exec       '\'a0000000-0000-0000-0000-000000000001\''
\set pm_acme    '\'a0000000-0000-0000-0000-000000000011\''
\set sc_acme    '\'a0000000-0000-0000-0000-000000000012\''
\set c1_acme    '\'a0000000-0000-0000-0000-000000000013\''
\set c2_acme    '\'a0000000-0000-0000-0000-000000000014\''
\set pm_bright  '\'a0000000-0000-0000-0000-000000000021\''
\set sc_bright  '\'a0000000-0000-0000-0000-000000000022\''
\set c1_bright  '\'a0000000-0000-0000-0000-000000000023\''
\set pm_past    '\'a0000000-0000-0000-0000-000000000031\''
-- Seeded projects / chats / notes
\set acme       '\'c0000000-0000-0000-0000-000000000001\''
\set bright     '\'c0000000-0000-0000-0000-000000000002\''
\set cafe       '\'c0000000-0000-0000-0000-000000000003\''
\set chat_acme  '\'e0000000-0000-0000-0000-000000000001\''
\set chat_bright '\'e0000000-0000-0000-0000-000000000002\''
\set chat_cross '\'e0000000-0000-0000-0000-000000000003\''
\set note_acme  '\'d0000000-0000-0000-0000-000000000001\''
\set note_bright '\'d0000000-0000-0000-0000-000000000003\''

-- Act as a signed-in user. Call `reset role;` to go back to the superuser.
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create function pg_temp.anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end $$;

-- 001: access helper functions behave and are locked down.

-- Every helper is SECURITY DEFINER, STABLE, and pins search_path.
select ok(
  (select bool_and(p.prosecdef and p.provolatile = 's' and p.proconfig @> array['search_path=""'])
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('is_active_user','is_exec','is_project_member','is_project_lead',
                       'is_lead','can_read_project','can_write_project_notes')),
  'helpers are SECURITY DEFINER + STABLE + fixed search_path'
);
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('is_active_user','is_exec','is_project_member','is_project_lead',
                       'is_lead','can_read_project','can_write_project_notes')),
  7, 'all 7 helpers exist');

-- match_chunks must be SECURITY INVOKER so RLS applies to it.
select ok(
  (select not p.prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'match_chunks'),
  'match_chunks is SECURITY INVOKER');

-- anon cannot call helpers.
select ok(not has_function_privilege('anon', 'public.is_exec()', 'execute'), 'anon cannot execute is_exec');
select ok(not has_function_privilege('anon', 'public.match_chunks(extensions.vector,uuid[],integer,text)', 'execute'), 'anon cannot execute match_chunks');
select ok(not has_function_privilege('authenticated', 'public.hook_before_user_created(jsonb)', 'execute'), 'users cannot call the signup hook');

select pg_temp.login(:exec);
select ok(public.is_exec(), 'exec: is_exec');
select ok(public.can_read_project(:cafe), 'exec: can read past project');
reset role;

select pg_temp.login(:pm_acme);
select ok(not public.is_exec(), 'pm: not exec');
select ok(public.is_lead(), 'current-semester PM is a lead');
select ok(public.is_project_lead(:acme), 'pm: lead on own project');
select ok(not public.is_project_lead(:bright), 'pm: not lead on other project');
select ok(public.can_read_project(:bright), 'pm: can browse other current project');
select ok(public.can_read_project(:cafe), 'pm: can browse past project');
reset role;

select pg_temp.login(:sc_bright);
select ok(public.is_lead(), 'current-semester SC is a lead');
reset role;

select pg_temp.login(:c1_acme);
select ok(not public.is_lead(), 'consultant is not a lead');
select ok(public.is_project_member(:acme), 'consultant is member of own project');
select ok(not public.can_read_project(:bright), 'consultant cannot read other project');
reset role;

-- A PM from a PAST semester only gets no elevated read.
select pg_temp.login(:pm_past);
select ok(not public.is_lead(), 'past-semester-only PM is NOT a lead');
select ok(public.can_read_project(:cafe), 'past PM can still read their own past project');
select ok(not public.can_read_project(:acme), 'past PM cannot read current projects');
reset role;

-- Deactivated users lose everything.
update public.profiles set active = false where id = :pm_acme;
select pg_temp.login(:pm_acme);
select ok(not public.is_lead(), 'inactive PM is not a lead');
select ok(not public.can_read_project(:acme), 'inactive PM cannot read own project');
select is((select count(*)::int from public.projects), 0, 'inactive PM sees no projects');
reset role;

select * from finish();
rollback;
