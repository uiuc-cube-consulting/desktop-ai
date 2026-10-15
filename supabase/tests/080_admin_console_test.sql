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

-- 080: admin console (pending memberships, role limits, admin_add_project_member,
-- set_current_semester, keep-one-exec). Migration: 20261016000001_admin_console.sql.

-- A project with no members yet, and two allowlisted people who haven't signed in.
insert into public.projects (id, semester_id, name)
select 'c0000000-0000-0000-0000-000000000099', id, 'Test Project' from public.semesters where is_current;
insert into public.allowed_emails (email) values ('new.pm@illinois.edu'), ('new.sc@illinois.edu');
\set newproj '\'c0000000-0000-0000-0000-000000000099\''

-- ---------------------------------------------------------------------------
-- pending_project_members: execs only
-- ---------------------------------------------------------------------------
select pg_temp.login(:exec);
select lives_ok($$ insert into public.pending_project_members (email, project_id, role)
  values ('new.pm@illinois.edu', 'c0000000-0000-0000-0000-000000000099', 'pm') $$,
  'exec can add an allowlisted, not-yet-signed-in email as pending PM');
select is((select count(*)::int from public.pending_project_members), 1, 'exec sees pending members');
reset role;

select pg_temp.login(:pm_acme);
select is((select count(*)::int from public.pending_project_members), 0, 'PM cannot see pending members');
select throws_ok($$ insert into public.pending_project_members (email, project_id, role)
  values ('new.sc@illinois.edu', 'c0000000-0000-0000-0000-000000000001', 'consultant') $$,
  '42501', null, 'PM cannot add pending members, even on their own project');
with u as (update public.pending_project_members set role = 'consultant' returning 1)
select is((select count(*)::int from u), 0, 'PM cannot change pending members');
reset role;

select pg_temp.login(:c1_acme);
select is((select count(*)::int from public.pending_project_members), 0, 'consultant cannot see pending members');
select throws_ok($$ insert into public.pending_project_members (email, project_id, role)
  values ('new.sc@illinois.edu', 'c0000000-0000-0000-0000-000000000001', 'consultant') $$,
  '42501', null, 'consultant cannot add pending members');
reset role;

select pg_temp.anon();
select throws_ok($$ select * from public.pending_project_members $$, '42501', null,
  'anon cannot read pending members');
reset role;

select pg_temp.login(:exec);
select throws_ok($$ insert into public.pending_project_members (email, project_id, role)
  values ('nobody@illinois.edu', 'c0000000-0000-0000-0000-000000000099', 'consultant') $$,
  '23503', null, 'pending email must be on the allowlist');
select throws_ok($$ insert into public.pending_project_members (email, project_id, role)
  values ('c1.bright@cube.test', 'c0000000-0000-0000-0000-000000000001', 'consultant') $$,
  '23514', null, 'someone who already signed in cannot be pending (must be a real member)');

-- ---------------------------------------------------------------------------
-- Role limits count pending people too
-- ---------------------------------------------------------------------------
select throws_ok($$ insert into public.pending_project_members (email, project_id, role)
  values ('new.sc@illinois.edu', 'c0000000-0000-0000-0000-000000000099', 'pm') $$,
  '23514', 'A project can have only 1 PM', 'a second pending PM is rejected');
select throws_ok($$ insert into public.pending_project_members (email, project_id, role)
  values ('new.sc@illinois.edu', 'c0000000-0000-0000-0000-000000000001', 'pm') $$,
  '23514', 'A project can have only 1 PM', 'a pending PM on a project that already has a PM is rejected');
select throws_ok($$ insert into public.project_members (project_id, user_id, role)
  values ('c0000000-0000-0000-0000-000000000099', 'a0000000-0000-0000-0000-000000000023', 'pm') $$,
  '23514', 'A project can have only 1 PM', 'a member PM is rejected while a PM is pending');
-- Acme has 1 SC (sc.acme). One pending SC fills it; then neither a pending nor a member SC fits.
select lives_ok($$ insert into public.pending_project_members (email, project_id, role)
  values ('new.sc@illinois.edu', 'c0000000-0000-0000-0000-000000000001', 'sc') $$,
  'pending SC allowed while under the 2-SC limit');
select throws_ok($$ update public.project_members set role = 'sc'
  where project_id = 'c0000000-0000-0000-0000-000000000001' and user_id = 'a0000000-0000-0000-0000-000000000013' $$,
  '23514', 'A project can have at most 2 SCs', 'member SC promotion counts pending SCs');
select lives_ok($$ update public.pending_project_members set role = 'sc'
  where email = 'new.sc@illinois.edu' and project_id = 'c0000000-0000-0000-0000-000000000001' $$,
  'updating your own pending row does not count against yourself');
reset role;

-- ---------------------------------------------------------------------------
-- Signup applies pending memberships
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role) values
  ('f0000000-0000-0000-0000-000000000080', 'New.PM@Illinois.edu', 'authenticated', 'authenticated');
select is((select role::text from public.project_members
  where user_id = 'f0000000-0000-0000-0000-000000000080' and project_id = :newproj), 'pm',
  'first sign-in turns a pending membership into a real one (case-insensitive email)');
select is((select count(*)::int from public.pending_project_members where email = 'new.pm@illinois.edu'), 0,
  'applied pending rows are removed');
select pg_temp.login('f0000000-0000-0000-0000-000000000080');
select is((select count(*)::int from public.projects where id = :newproj), 1,
  'the new member can see their project right away');
reset role;

-- A pending row that no longer fits (someone else became PM meanwhile, e.g. via the dashboard)
-- is skipped, and sign-in still succeeds.
insert into public.allowed_emails (email) values ('late.pm@illinois.edu');
insert into public.projects (id, semester_id, name)
select 'c0000000-0000-0000-0000-000000000098', id, 'Test Project 2' from public.semesters where is_current;
insert into public.pending_project_members (email, project_id, role)
  values ('late.pm@illinois.edu', 'c0000000-0000-0000-0000-000000000098', 'pm');
alter table public.project_members disable trigger project_members_sc_limit;
insert into public.project_members (project_id, user_id, role)
  values ('c0000000-0000-0000-0000-000000000098', 'a0000000-0000-0000-0000-000000000023', 'pm');
alter table public.project_members enable trigger project_members_sc_limit;
select lives_ok($$ insert into auth.users (id, email, aud, role) values
  ('f0000000-0000-0000-0000-000000000081', 'late.pm@illinois.edu', 'authenticated', 'authenticated') $$,
  'a pending membership that can no longer apply never blocks sign-in');
select is((select count(*)::int from public.profiles where id = 'f0000000-0000-0000-0000-000000000081'), 1,
  '...and the profile is still created');
select is((select count(*)::int from public.project_members where user_id = 'f0000000-0000-0000-0000-000000000081'), 0,
  '...without the conflicting membership');

-- Removing an email from the allowlist removes its pending memberships.
select pg_temp.login(:exec);
select lives_ok($$ delete from public.allowed_emails where email = 'new.sc@illinois.edu' $$, 'exec removes an allowlisted email');
select is((select count(*)::int from public.pending_project_members where email = 'new.sc@illinois.edu'), 0,
  'its pending memberships go with it');
reset role;

-- ---------------------------------------------------------------------------
-- admin_add_project_member
-- ---------------------------------------------------------------------------
select pg_temp.login(:exec);
select is(public.admin_add_project_member(:acme, '  Fresh.Person@Illinois.edu ', 'consultant'), 'pending',
  'exec adds a brand-new email: allowlisted and pending');
select is((select count(*)::int from public.allowed_emails where email = 'fresh.person@illinois.edu'), 1,
  '...the email is allowlisted, lower-cased and trimmed');
select is(public.admin_add_project_member(:acme, 'c1.bright@cube.test', 'consultant'), 'member',
  'exec adds someone who already signed in: a real membership');
select is((select role::text from public.project_members where project_id = :acme and user_id = :c1_bright), 'consultant',
  '...with the given role');
select is(public.admin_add_project_member(:acme, 'c1.bright@cube.test', 'sc'), 'member',
  'calling again changes the role');
select is((select role::text from public.project_members where project_id = :acme and user_id = :c1_bright), 'sc',
  '...to SC');
select throws_ok($$ select public.admin_add_project_member('c0000000-0000-0000-0000-000000000001', 'c2.bright@cube.test', 'sc') $$,
  '23514', 'A project can have at most 2 SCs', 'role limits still apply');
select throws_ok($$ select public.admin_add_project_member('c0000000-0000-0000-0000-000000000001', 'not-an-email', 'consultant') $$,
  '22023', null, 'invalid email rejected');
reset role;

select pg_temp.login(:pm_acme);
select throws_ok($$ select public.admin_add_project_member('c0000000-0000-0000-0000-000000000001', 'x@illinois.edu', 'consultant') $$,
  '42501', null, 'PM cannot add members, even to their own project');
reset role;
select pg_temp.login(:c1_acme);
select throws_ok($$ select public.admin_add_project_member('c0000000-0000-0000-0000-000000000001', 'x@illinois.edu', 'consultant') $$,
  '42501', null, 'consultant cannot add members');
reset role;
select pg_temp.anon();
select throws_ok($$ select public.admin_add_project_member('c0000000-0000-0000-0000-000000000001', 'x@illinois.edu', 'consultant') $$,
  '42501', null, 'anon cannot call admin_add_project_member');
reset role;
select is((select count(*)::int from public.allowed_emails where email = 'x@illinois.edu'), 0,
  'failed calls allowlisted nobody');

-- ---------------------------------------------------------------------------
-- set_current_semester
-- ---------------------------------------------------------------------------
insert into public.semesters (id, name, starts_on, ends_on)
  values ('b0000000-0000-0000-0000-000000000099', 'Spring 2027', '2027-01-19', '2027-05-14');

select pg_temp.login(:pm_acme);
select throws_ok($$ select public.set_current_semester('b0000000-0000-0000-0000-000000000099') $$,
  '42501', null, 'PM cannot change the current semester');
reset role;
select pg_temp.login(:c1_acme);
select throws_ok($$ select public.set_current_semester('b0000000-0000-0000-0000-000000000099') $$,
  '42501', null, 'consultant cannot change the current semester');
reset role;
select pg_temp.anon();
select throws_ok($$ select public.set_current_semester('b0000000-0000-0000-0000-000000000099') $$,
  '42501', null, 'anon cannot change the current semester');
reset role;

select pg_temp.login(:exec);
select throws_ok($$ select public.set_current_semester('b0000000-0000-0000-0000-000000000000') $$,
  'P0002', null, 'unknown semester rejected');
select lives_ok($$ select public.set_current_semester('b0000000-0000-0000-0000-000000000099') $$,
  'exec switches the current semester');
select is((select name from public.semesters where is_current), 'Spring 2027', 'the new semester is current');
select is((select count(*)::int from public.semesters where is_current), 1, 'exactly one semester is current');
reset role;

-- ---------------------------------------------------------------------------
-- Keep at least one active exec
-- ---------------------------------------------------------------------------
select pg_temp.login(:exec);
select throws_ok($$ update public.profiles set is_exec = false where id = 'a0000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'the only exec cannot demote themselves');
select throws_ok($$ update public.profiles set active = false where id = 'a0000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'the only exec cannot deactivate themselves');
select lives_ok($$ update public.profiles set is_exec = true where id = 'a0000000-0000-0000-0000-000000000012' $$,
  'exec promotes a second exec');
select lives_ok($$ update public.profiles set is_exec = false where id = 'a0000000-0000-0000-0000-000000000001' $$,
  'with another active exec, demoting works');
reset role;
-- The dashboard (not an API role) can always fix things.
update public.profiles set is_exec = false where id = 'a0000000-0000-0000-0000-000000000012';
select is((select count(*)::int from public.profiles where is_exec and active), 0,
  'dashboard/service writes are not blocked by the keep-one-exec guard');

select * from finish();
rollback;
