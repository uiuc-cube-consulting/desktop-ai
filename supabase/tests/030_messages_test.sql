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

-- 030: messages follow their chat.

select pg_temp.login(:c1_acme);
select is((select count(*)::int from public.messages where chat_id = :chat_bright), 0, 'consultant cannot read another project''s messages');
select lives_ok($$ insert into public.messages (chat_id, role, content) values ('e0000000-0000-0000-0000-000000000001', 'user', 'hi') $$,
  'owner can add messages to own chat');
reset role;

select pg_temp.login(:c2_acme);
select is((select count(*)::int from public.messages where chat_id = :chat_acme) > 0, true, 'teammate can read messages in own project');
select throws_ok($$ insert into public.messages (chat_id, role, content) values ('e0000000-0000-0000-0000-000000000001', 'user', 'injected') $$,
  '42501', null, 'cannot add messages to someone else''s chat');
select results_eq($$ with u as (update public.messages set content = 'edited' where chat_id = 'e0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'user cannot edit someone else''s message');
select results_eq($$ with d as (delete from public.messages where chat_id = 'e0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'user cannot delete someone else''s message');
reset role;

select pg_temp.login(:exec);
select is((select count(*)::int from public.messages where chat_id = :chat_acme) > 0, true, 'exec reads any message');
select results_eq($$ with u as (update public.messages set content = 'exec edit' where chat_id = 'e0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'exec cannot edit someone else''s message');
reset role;

select pg_temp.login(:pm_bright);
select is((select count(*)::int from public.messages where chat_id = :chat_acme) > 0, true, 'current PM browses messages in other projects');
select is((select count(*)::int from public.messages where chat_id = :chat_cross), 0, 'PM cannot read exec cross-project messages');
reset role;

select pg_temp.login(:pm_past);
select is((select count(*)::int from public.messages where chat_id = :chat_acme), 0, 'past-only PM cannot read current messages');
reset role;

select pg_temp.login(:c1_acme);
select results_eq($$ with u as (update public.messages set content = 'fixed typo' where chat_id = 'e0000000-0000-0000-0000-000000000001' and role = 'user' returning 1) select count(*)::int from u $$,
  $$ values (2) $$, 'owner can edit own messages');
reset role;

-- Pasted-text attachments (#90): stored on the message, same visibility as the message.
select col_default_is('public', 'messages', 'attachments', '[]'::jsonb, 'attachments default to an empty list');

select pg_temp.login(:c1_acme);
select lives_ok($$ insert into public.messages (chat_id, role, content, attachments) values ('e0000000-0000-0000-0000-000000000001', 'user', 'notes attached', '[{"kind": "pasted_text", "text": "Action: call Jordan"}]') $$,
  'owner can save pasted text with a message');
select throws_ok($$ insert into public.messages (chat_id, role, content, attachments) values ('e0000000-0000-0000-0000-000000000001', 'user', 'bad', '{"kind": "pasted_text"}') $$,
  '23514', null, 'attachments must be a list');
select throws_ok($$ insert into public.messages (chat_id, role, content, attachments) values ('e0000000-0000-0000-0000-000000000001', 'user', 'huge', jsonb_build_array(jsonb_build_object('kind', 'pasted_text', 'text', repeat('x', 4000001)))) $$,
  '23514', null, 'attachments are size-capped');
reset role;

select pg_temp.login(:c2_acme);
select is((select attachments->0->>'text' from public.messages where chat_id = :chat_acme and content = 'notes attached'),
  'Action: call Jordan', 'teammate sees pasted text in a project chat');
reset role;

select pg_temp.login(:c1_bright);
select is((select count(*)::int from public.messages where content = 'notes attached'), 0,
  'another project cannot see the pasted text');
reset role;

select * from finish();
rollback;
