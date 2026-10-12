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

-- 020: chats. Filing rules + read/write rules.

-- READ
select pg_temp.login(:c1_acme);
select is((select count(*)::int from public.chats where id = :chat_bright), 0, 'consultant cannot read another project''s chat');
select is((select count(*)::int from public.chats where id = :chat_cross), 0, 'consultant cannot read exec cross-project chat');
reset role;

select pg_temp.login(:c2_acme);
select is((select count(*)::int from public.chats where id = :chat_acme), 1, 'consultant reads teammate''s chat in own project');
reset role;

select pg_temp.login(:pm_bright);
select is((select count(*)::int from public.chats where id = :chat_acme), 1, 'current PM browses other project''s chat');
select is((select count(*)::int from public.chats where id = :chat_cross), 0, 'PM cannot read exec cross-project chat');
reset role;

select pg_temp.login(:pm_past);
select is((select count(*)::int from public.chats where id = :chat_acme), 0, 'past-semester-only PM gets no elevated chat read');
reset role;

select pg_temp.login(:exec);
select is((select count(*)::int from public.chats), 3, 'exec reads all chats');
reset role;

-- WRITE: filing rules
select pg_temp.login(:c1_acme);
select lives_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000013', 'c0000000-0000-0000-0000-000000000001', 'ok') $$,
  'consultant can create chat in own project');
select throws_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000013', 'c0000000-0000-0000-0000-000000000002', 'nope') $$,
  null, null, 'consultant cannot file a chat into another project');
select throws_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000013', null, 'nope') $$,
  null, null, 'consultant cannot create cross-project chat');
select throws_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000014', 'c0000000-0000-0000-0000-000000000001', 'spoof') $$,
  null, null, 'cannot create a chat owned by someone else');
select throws_ok($$ update public.chats set project_id = 'c0000000-0000-0000-0000-000000000002' where id = 'e0000000-0000-0000-0000-000000000001' $$,
  null, null, 'consultant cannot move own chat into another project');
reset role;

select pg_temp.login(:pm_acme);
select lives_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000011', 'c0000000-0000-0000-0000-000000000001', 'ok') $$,
  'PM can create chat in own project');
select throws_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000011', 'c0000000-0000-0000-0000-000000000002', 'nope') $$,
  null, null, 'PM cannot file a chat into a project they are not on (even though they can browse it)');
select throws_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000011', null, 'nope') $$,
  null, null, 'PM cannot create cross-project chat');
reset role;

select pg_temp.login(:sc_bright);
select throws_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000022', null, 'nope') $$,
  null, null, 'SC cannot create cross-project chat');
reset role;

select pg_temp.login(:exec);
select lives_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000001', null, 'cross') $$,
  'exec can create cross-project chat');
select lives_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'any') $$,
  'exec can file a chat into any project');
-- Execs can read but not edit other people's chats.
select results_eq($$ with u as (update public.chats set title = 'exec edit' where id = 'e0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'exec cannot rename someone else''s chat');
select results_eq($$ with d as (delete from public.chats where id = 'e0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'exec cannot delete someone else''s chat');
reset role;

-- Owners can rename/delete their own; teammates cannot.
select pg_temp.login(:c2_acme);
select results_eq($$ with u as (update public.chats set title = 'teammate edit' where id = 'e0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'teammate cannot rename someone else''s chat');
reset role;

select pg_temp.login(:c1_acme);
select results_eq($$ with u as (update public.chats set title = 'renamed' where id = 'e0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from u $$,
  $$ values (1) $$, 'owner can rename own chat');
select results_eq($$ with d as (delete from public.chats where id = 'e0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from d $$,
  $$ values (1) $$, 'owner can delete own chat');
reset role;

-- The filing trigger holds even without RLS (e.g. dashboard / service role).
select throws_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000013', null, 'admin path') $$,
  '23514', null, 'trigger rejects non-exec cross-project chat even for superuser');
select throws_ok($$ insert into public.chats (owner_id, project_id, title) values ('a0000000-0000-0000-0000-000000000013', 'c0000000-0000-0000-0000-000000000002', 'admin path') $$,
  '23514', null, 'trigger rejects non-member filing even for superuser');

select * from finish();
rollback;
