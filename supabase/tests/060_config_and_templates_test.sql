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

-- 060: app_config and prompt_templates.

select pg_temp.login(:c1_acme);
select is((select value #>> '{}' from public.app_config where key = 'chat_model'), 'qwen3:8b', 'any member reads app_config');
select results_eq($$ with u as (update public.app_config set value = '"evil:latest"' where key = 'chat_model' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'non-exec cannot edit app_config');
select throws_ok($$ insert into public.app_config (key, value) values ('x', '1') $$, '42501', null, 'non-exec cannot add app_config keys');
select is((select count(*)::int from public.prompt_templates where scope = 'global'), 5, 'members see the 5 global templates');
select throws_ok($$ insert into public.prompt_templates (title, body, scope, created_by) values ('t', 'b', 'global', 'a0000000-0000-0000-0000-000000000013') $$,
  '42501', null, 'consultant cannot create global templates');
select throws_ok($$ insert into public.prompt_templates (title, body, scope, project_id, created_by) values ('t', 'b', 'project', 'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000013') $$,
  '42501', null, 'consultant cannot create project templates');
reset role;

select pg_temp.login(:pm_acme);
select results_eq($$ with u as (update public.app_config set value = '"evil:latest"' where key = 'chat_model' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'PM cannot edit app_config');
select lives_ok($$ insert into public.prompt_templates (title, body, scope, project_id, created_by) values ('Acme weekly update', 'b', 'project', 'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000011') $$,
  'PM can create a template for own project');
select throws_ok($$ insert into public.prompt_templates (title, body, scope, project_id, created_by) values ('t', 'b', 'project', 'c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000011') $$,
  '42501', null, 'PM cannot create a template for another project');
reset role;

select pg_temp.login(:c1_bright);
select is((select count(*)::int from public.prompt_templates where scope = 'project'), 0, 'consultant cannot see other project''s templates');
reset role;

select pg_temp.login(:exec);
select results_eq($$ with u as (update public.app_config set value = '"qwen3:14b"' where key = 'chat_model' returning 1) select count(*)::int from u $$,
  $$ values (1) $$, 'exec can edit app_config');
select lives_ok($$ insert into public.prompt_templates (title, body, scope, created_by) values ('Exec template', 'b', 'global', 'a0000000-0000-0000-0000-000000000001') $$,
  'exec can create global templates');
reset role;

select * from finish();
rollback;
