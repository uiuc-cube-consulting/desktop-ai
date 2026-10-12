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

-- 010: semesters, projects, project_members, profiles, allowed_emails.

-- Project visibility per role
select pg_temp.login(:exec);
select is((select count(*)::int from public.projects), 3, 'exec sees all 3 projects');
reset role;

select pg_temp.login(:pm_acme);
select is((select count(*)::int from public.projects), 3, 'current PM browses all projects');
select is((select count(*)::int from public.project_members), 10, 'current PM sees all memberships');
reset role;

select pg_temp.login(:c1_acme);
select results_eq('select id from public.projects', array[:acme::uuid], 'consultant sees only own project');
select is((select count(*)::int from public.project_members where project_id = :bright), 0, 'consultant cannot see other project''s members');
reset role;

select pg_temp.login(:c1_bright);
select is((select count(*)::int from public.projects), 2, 'consultant on 2 projects (current + past) sees both');
reset role;

select pg_temp.login(:pm_past);
select results_eq('select id from public.projects', array[:cafe::uuid], 'past-only PM sees only their own past project');
reset role;

-- Only execs manage org structure
select pg_temp.login(:pm_acme);
select throws_ok($$ insert into public.semesters (name, starts_on, ends_on) values ('Spring 2027', '2027-01-10', '2027-05-10') $$,
  '42501', null, 'PM cannot create semesters');
select throws_ok($$ insert into public.projects (semester_id, name) values ('b0000000-0000-0000-0000-000000000002', 'Rogue') $$,
  '42501', null, 'PM cannot create projects');
select throws_ok($$ insert into public.project_members (project_id, user_id, role) values ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000011', 'consultant') $$,
  '42501', null, 'PM cannot add members');
select results_eq($$ with u as (update public.projects set name = 'Hacked' where id = 'c0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'PM cannot rename own project');
select results_eq($$ with d as (delete from public.project_members where project_id = 'c0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'PM cannot remove members');
reset role;

select pg_temp.login(:exec);
select lives_ok($$ insert into public.projects (semester_id, name) values ('b0000000-0000-0000-0000-000000000002', 'New Project') $$, 'exec can create projects');
select lives_ok($$ insert into public.project_members (project_id, user_id, role) values ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000014', 'consultant') $$, 'exec can add members');
reset role;

-- Membership limits
select throws_ok($$ insert into public.project_members (project_id, user_id, role) values ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000021', 'pm') $$,
  '23505', null, 'at most 1 PM per project');
insert into public.project_members (project_id, user_id, role) values ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000022', 'sc');
select throws_ok($$ insert into public.project_members (project_id, user_id, role) values ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000031', 'sc') $$,
  '23514', null, 'at most 2 SCs per project');
select throws_ok($$ update public.semesters set is_current = true where name = 'Spring 2026' $$,
  '23505', null, 'only one current semester');

-- Profiles
select pg_temp.login(:c1_acme);
select lives_ok($$ update public.profiles set full_name = 'New Name' where id = 'a0000000-0000-0000-0000-000000000013' $$, 'user can rename self');
select throws_ok($$ update public.profiles set is_exec = true where id = 'a0000000-0000-0000-0000-000000000013' $$,
  '42501', null, 'user cannot make self exec');
select results_eq($$ with u as (update public.profiles set full_name = 'x' where id = 'a0000000-0000-0000-0000-000000000011' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'user cannot edit someone else''s profile');
select is((select count(*)::int from public.allowed_emails), 0, 'non-exec cannot read the allowlist');
select throws_ok($$ insert into public.allowed_emails (email) values ('friend@gmail.com') $$, '42501', null, 'non-exec cannot add to allowlist');
reset role;

select pg_temp.login(:exec);
select lives_ok($$ update public.profiles set is_exec = true where id = 'a0000000-0000-0000-0000-000000000012' $$, 'exec can promote someone to exec');
select lives_ok($$ insert into public.allowed_emails (email) values ('new.member@illinois.edu') $$, 'exec can add to allowlist');
reset role;

-- Signed-out (anon key) sees nothing and can't write.
select pg_temp.anon();
select throws_ok('select count(*) from public.projects', '42501', null, 'anon cannot read projects');
select throws_ok('select count(*) from public.app_config', '42501', null, 'anon cannot read app_config');
reset role;

select * from finish();
rollback;
