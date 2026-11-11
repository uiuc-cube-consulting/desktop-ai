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
\set c1_bright  '\'a0000000-0000-0000-0000-000000000023\''
\set c2_bright  '\'a0000000-0000-0000-0000-000000000024\''
\set pm_past    '\'a0000000-0000-0000-0000-000000000031\''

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

-- 090: answer feedback (thumbs up / down) on assistant messages (#13).
--
-- Seeded messages have generated IDs, so look them up once (as the superuser) and keep
-- them in settings. The SQL strings below read them back with current_setting(...), because
-- psql variables are not substituted inside $$ quotes.
--   t.m_acme   an assistant answer in the Acme chat (owner: c1.acme; Acme team + leads + execs can read)
--   t.u_acme   a USER message in the same chat
--   t.m_bright an assistant answer in the Brightside chat (owner: c1.bright)
select set_config('t.m_acme', (select id::text from public.messages
  where chat_id = 'e0000000-0000-0000-0000-000000000001' and role = 'assistant' limit 1), true);
select set_config('t.u_acme', (select id::text from public.messages
  where chat_id = 'e0000000-0000-0000-0000-000000000001' and role = 'user' limit 1), true);
select set_config('t.m_bright', (select id::text from public.messages
  where chat_id = 'e0000000-0000-0000-0000-000000000002' and role = 'assistant' limit 1), true);

-- ---------------------------------------------------------------------------
-- The table exists and is protected
-- ---------------------------------------------------------------------------
select has_table('public', 'message_feedback', 'message_feedback table exists');
select results_eq($$ select relrowsecurity from pg_class where oid = to_regclass('public.message_feedback') $$,
  $$ values (true) $$, 'row-level security is enabled on message_feedback');

-- ---------------------------------------------------------------------------
-- The chat owner rates, changes their mind, and removes a rating
-- ---------------------------------------------------------------------------
select pg_temp.login(:c1_acme);
select lives_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_acme')::uuid, 1) $$,
  'chat owner can rate an answer in their chat');
select results_eq($$ select user_id::text from public.message_feedback where message_id = current_setting('t.m_acme')::uuid $$,
  $$ values ('a0000000-0000-0000-0000-000000000013') $$, 'user_id defaults to the signed-in user');
select throws_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_acme')::uuid, -1) $$,
  '23505', null, 'a second rating by the same person on the same answer is refused (primary key)');

-- Edit path: change the rating and add a comment, then flip back (the app clears the comment on a flip to thumbs up).
select results_eq($$ with u as (update public.message_feedback set rating = -1, comment = 'pricing is outdated' where message_id = current_setting('t.m_acme')::uuid returning 1) select count(*)::int from u $$,
  $$ values (1) $$, 'owner can change their own rating and add a comment');
select results_eq($$ select rating::int, comment from public.message_feedback where message_id = current_setting('t.m_acme')::uuid $$,
  $$ values (-1, 'pricing is outdated'::text) $$, 'the thumbs-down and its comment were stored');
select results_eq($$ with u as (update public.message_feedback set rating = 1, comment = null where message_id = current_setting('t.m_acme')::uuid returning 1) select count(*)::int from u $$,
  $$ values (1) $$, 'owner can flip a thumbs-down with a comment to a thumbs-up and clear the comment');
select results_eq($$ select rating::int, comment from public.message_feedback where message_id = current_setting('t.m_acme')::uuid $$,
  $$ values (1, null::text) $$, 'after the flip the row is a thumbs-up with no comment');

-- Fluctuation: flip back and forth, and re-save repeatedly. There must still be exactly one row.
select lives_ok($$ do $flip$ begin
    update public.message_feedback set rating = -1 where message_id = current_setting('t.m_acme')::uuid;
    update public.message_feedback set rating = 1  where message_id = current_setting('t.m_acme')::uuid;
    update public.message_feedback set rating = -1 where message_id = current_setting('t.m_acme')::uuid;
    update public.message_feedback set rating = 1  where message_id = current_setting('t.m_acme')::uuid;
  end $flip$ $$, 'flipping thumbs up and down repeatedly works');
select lives_ok($$ do $upsert$ begin
    for i in 1..5 loop
      insert into public.message_feedback (message_id, rating, comment)
        values (current_setting('t.m_acme')::uuid, case when i % 2 = 0 then 1 else -1 end, null)
        on conflict (message_id, user_id) do update set rating = excluded.rating, comment = excluded.comment;
    end loop;
  end $upsert$ $$, 'saving the same rating again and again (upsert) works');
select results_eq($$ select count(*)::int from public.message_feedback where message_id = current_setting('t.m_acme')::uuid $$,
  $$ values (1) $$, 'after many flips and re-saves there is still exactly one row for this person and answer');
select results_eq($$ select rating::int from public.message_feedback where message_id = current_setting('t.m_acme')::uuid $$,
  $$ values (-1) $$, 'the last save wins (the 5th upsert was a thumbs-down)');

-- Remove path: deleting really deletes (no soft delete), and you can rate again afterwards.
select results_eq($$ with d as (delete from public.message_feedback where message_id = current_setting('t.m_acme')::uuid returning 1) select count(*)::int from d $$,
  $$ values (1) $$, 'owner can remove their own rating');
select results_eq($$ select count(*)::int from public.message_feedback where message_id = current_setting('t.m_acme')::uuid $$,
  $$ values (0) $$, 'a removed rating is gone from the table, not hidden');
select lives_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_acme')::uuid, 1) $$,
  'after removing a rating the person can rate the same answer again');

-- Not allowed, even in your own chat
select throws_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.u_acme')::uuid, 1) $$,
  '42501', null, 'cannot rate a user message, only assistant answers');
reset role;

-- ---------------------------------------------------------------------------
-- A teammate (same project, not the chat owner)
-- ---------------------------------------------------------------------------
select pg_temp.login(:c2_acme);
select throws_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_acme')::uuid, 0) $$,
  '23514', null, 'a rating of 0 is refused');
select throws_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_acme')::uuid, 2) $$,
  '23514', null, 'a rating of 2 is refused');
select throws_ok($$ insert into public.message_feedback (message_id, rating, comment) values (current_setting('t.m_acme')::uuid, -1, repeat('x', 2001)) $$,
  '23514', null, 'a comment longer than 2000 characters is refused');
select lives_ok($$ insert into public.message_feedback (message_id, rating, comment) values (current_setting('t.m_acme')::uuid, -1, 'wrong tier names') $$,
  'a teammate (not the chat owner) can rate an answer they can read');
select results_eq($$ select count(*)::int from public.message_feedback $$,
  $$ values (1) $$, 'a teammate sees only their own rating, not the chat owner''s');
select results_eq($$ with u as (update public.message_feedback set rating = -1 where user_id = 'a0000000-0000-0000-0000-000000000013' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'cannot edit someone else''s rating');
select results_eq($$ with d as (delete from public.message_feedback where user_id = 'a0000000-0000-0000-0000-000000000013' returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'cannot remove someone else''s rating');
reset role;

-- ---------------------------------------------------------------------------
-- Leads and execs who are only browsing the chat can rate too, but cannot pretend to be someone else
-- ---------------------------------------------------------------------------
select pg_temp.login(:sc_acme);
select throws_ok($$ insert into public.message_feedback (message_id, user_id, rating) values (current_setting('t.m_acme')::uuid, 'a0000000-0000-0000-0000-000000000001', 1) $$,
  '42501', null, 'cannot save a rating under someone else''s user_id');
reset role;

select pg_temp.login(:pm_bright);
select lives_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_acme')::uuid, 1) $$,
  'a PM browsing another project''s chat can rate its answers');
select results_eq($$ select count(*)::int from public.message_feedback $$,
  $$ values (1) $$, 'a PM sees only their own rating');
reset role;

select pg_temp.login(:exec);
select lives_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_acme')::uuid, 1) $$,
  'an exec can rate an answer');
select results_eq($$ select count(*)::int from public.message_feedback $$,
  $$ values (4) $$, 'an exec can read everyone''s ratings (owner, teammate, PM and exec)');
select results_eq($$ with u as (update public.message_feedback set rating = -1 where user_id = 'a0000000-0000-0000-0000-000000000013' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'an exec can read but not change someone else''s rating');
select results_eq($$ with d as (delete from public.message_feedback where user_id = 'a0000000-0000-0000-0000-000000000013' returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'an exec cannot remove someone else''s rating');
reset role;

select pg_temp.login(:c1_acme);
select results_eq($$ select count(*)::int from public.message_feedback $$,
  $$ values (1) $$, 'the chat owner sees only their own rating even though four people rated');
reset role;

-- ---------------------------------------------------------------------------
-- People who cannot read the answer cannot rate it
-- ---------------------------------------------------------------------------
select pg_temp.login(:c1_bright);
select throws_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_acme')::uuid, 1) $$,
  '42501', null, 'a consultant on another project cannot rate an answer they cannot read');
select lives_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_bright')::uuid, 1) $$,
  'but they can rate answers in their own project');
reset role;

select pg_temp.login(:c2_bright);
select throws_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_acme')::uuid, 1) $$,
  '42501', null, 'a second consultant on the other project is refused too');
reset role;

select pg_temp.login(:pm_past);
select throws_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_acme')::uuid, 1) $$,
  '42501', null, 'a PM from a past semester only (no longer a lead) cannot rate current answers');
reset role;

select pg_temp.anon();
select throws_ok($$ insert into public.message_feedback (message_id, rating) values (current_setting('t.m_acme')::uuid, 1) $$,
  '42501', null, 'signed-out users cannot rate');
select throws_ok($$ select * from public.message_feedback $$,
  '42501', null, 'signed-out users cannot read ratings');
reset role;

select results_eq($$ select count(*)::int from public.message_feedback $$,
  $$ values (5) $$, 'the superuser sees the 5 ratings that were allowed, none of the refused ones');

-- ---------------------------------------------------------------------------
-- Losing access: you can still take your own rating back, but not change it
-- ---------------------------------------------------------------------------
delete from public.project_members
  where user_id = 'a0000000-0000-0000-0000-000000000014' and project_id = 'c0000000-0000-0000-0000-000000000001';

select pg_temp.login(:c2_acme);
select results_eq($$ select count(*)::int from public.messages where chat_id = 'e0000000-0000-0000-0000-000000000001' $$,
  $$ values (0) $$, 'precondition: the teammate can no longer read the chat');
select throws_ok($$ update public.message_feedback set rating = 1 where message_id = current_setting('t.m_acme')::uuid $$,
  '42501', null, 'after losing access you cannot change your rating');
select results_eq($$ with d as (delete from public.message_feedback where message_id = current_setting('t.m_acme')::uuid returning 1) select count(*)::int from d $$,
  $$ values (1) $$, 'but you can still remove your own rating after losing access');
reset role;

-- ---------------------------------------------------------------------------
-- Deactivated accounts see and change nothing
-- ---------------------------------------------------------------------------
update public.profiles set active = false where id = :c1_acme;
select pg_temp.login(:c1_acme);
select results_eq($$ select count(*)::int from public.message_feedback $$,
  $$ values (0) $$, 'a deactivated user sees no ratings');
select results_eq($$ with u as (update public.message_feedback set rating = -1 returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'a deactivated user cannot change a rating');
select results_eq($$ with d as (delete from public.message_feedback returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'a deactivated user cannot remove a rating');
reset role;

-- ---------------------------------------------------------------------------
-- Ratings disappear with their answer (e.g. when the owner regenerates)
-- ---------------------------------------------------------------------------
delete from public.messages where id = current_setting('t.m_acme')::uuid;
select results_eq($$ select count(*)::int from public.message_feedback where message_id = current_setting('t.m_acme')::uuid $$,
  $$ values (0) $$, 'deleting an answer deletes its ratings');
select results_eq($$ select count(*)::int from public.message_feedback where message_id = current_setting('t.m_bright')::uuid $$,
  $$ values (1) $$, 'ratings on other answers are untouched');

select * from finish();
rollback;
