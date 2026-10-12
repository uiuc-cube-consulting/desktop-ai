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

-- 040: project notes. Read = project access. Write = exec, or PM/SC on that project.

select pg_temp.login(:c1_acme);
select is((select count(*)::int from public.project_notes where project_id = :acme), 2, 'consultant reads own project notes');
select is((select count(*)::int from public.project_notes where id = :note_bright), 0, 'consultant cannot read another project''s note');
select throws_ok($$ insert into public.project_notes (project_id, title, body, created_by) values ('c0000000-0000-0000-0000-000000000001', 'x', 'y', 'a0000000-0000-0000-0000-000000000013') $$,
  '42501', null, 'consultant cannot write notes (read only)');
select results_eq($$ with u as (update public.project_notes set body = 'x' where id = 'd0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'consultant cannot edit notes');
select results_eq($$ with d as (delete from public.project_notes where id = 'd0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'consultant cannot delete notes');
reset role;

select pg_temp.login(:sc_acme);
select lives_ok($$ insert into public.project_notes (project_id, title, body, category, created_by) values ('c0000000-0000-0000-0000-000000000001', 'Decision', 'We picked option B', 'decisions', 'a0000000-0000-0000-0000-000000000012') $$,
  'SC can write notes on own project');
select results_eq($$ with u as (update public.project_notes set body = 'updated' where id = 'd0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from u $$,
  $$ values (1) $$, 'SC can edit any note on own project');
reset role;

select pg_temp.login(:pm_acme);
select is((select count(*)::int from public.project_notes where id = :note_bright), 1, 'PM can browse other project''s notes');
select throws_ok($$ insert into public.project_notes (project_id, title, body, created_by) values ('c0000000-0000-0000-0000-000000000002', 'x', 'y', 'a0000000-0000-0000-0000-000000000011') $$,
  '42501', null, 'PM cannot write notes on a project they are not on');
select results_eq($$ with u as (update public.project_notes set body = 'x' where id = 'd0000000-0000-0000-0000-000000000003' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'PM cannot edit another project''s notes');
select throws_ok($$ insert into public.project_notes (project_id, title, body, created_by) values ('c0000000-0000-0000-0000-000000000001', 'x', 'y', 'a0000000-0000-0000-0000-000000000012') $$,
  '42501', null, 'cannot write a note attributed to someone else');
reset role;

select pg_temp.login(:pm_past);
select is((select count(*)::int from public.project_notes where project_id = :acme), 0, 'past-only PM cannot read current notes');
reset role;

select pg_temp.login(:exec);
select lives_ok($$ insert into public.project_notes (project_id, title, body, created_by) values ('c0000000-0000-0000-0000-000000000002', 'Exec note', 'y', 'a0000000-0000-0000-0000-000000000001') $$,
  'exec can write notes on any project');
reset role;

select * from finish();
rollback;
