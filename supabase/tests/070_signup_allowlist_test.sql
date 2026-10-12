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

-- 070: sign-up allowlist.

-- Non-allowlisted signup -> no profile.
insert into auth.users (id, email, aud, role) values
  ('f0000000-0000-0000-0000-000000000001', 'random.person@gmail.com', 'authenticated', 'authenticated');
select is((select count(*)::int from public.profiles where id = 'f0000000-0000-0000-0000-000000000001'), 0,
  'non-allowlisted signup gets no profile');

-- ...and that user sees nothing.
select pg_temp.login('f0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.projects), 0, 'no-profile user sees no projects');
select is((select count(*)::int from public.app_config), 0, 'no-profile user sees no config');
select is((select count(*)::int from public.prompt_templates), 0, 'no-profile user sees no templates');
select throws_ok($$ insert into public.chats (owner_id, project_id) values ('f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001') $$,
  null, null, 'no-profile user cannot create chats');
reset role;

-- Allowlisted signup -> profile (case-insensitive), with exec bootstrap flag honored.
insert into public.allowed_emails (email, grant_exec) values ('new.exec@illinois.edu', true);
insert into auth.users (id, email, aud, role, raw_user_meta_data) values
  ('f0000000-0000-0000-0000-000000000002', 'New.Exec@Illinois.edu', 'authenticated', 'authenticated', '{"full_name":"New Exec"}');
select is((select is_exec from public.profiles where id = 'f0000000-0000-0000-0000-000000000002'), true,
  'allowlisted signup gets a profile; grant_exec bootstraps an exec');
select is((select full_name from public.profiles where id = 'f0000000-0000-0000-0000-000000000002'), 'New Exec',
  'full_name comes from Google metadata');

-- The Auth hook rejects non-allowlisted emails before the user is even created.
select is(public.hook_before_user_created('{"user":{"email":"random.person@gmail.com"}}') -> 'error' ->> 'http_code', '403',
  'auth hook rejects non-allowlisted email');
select is(public.hook_before_user_created('{"user":{"email":"PM.ACME@cube.test"}}'), '{}'::jsonb,
  'auth hook allows allowlisted email (case-insensitive)');

select * from finish();
rollback;
