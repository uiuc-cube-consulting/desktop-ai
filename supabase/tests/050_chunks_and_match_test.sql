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

-- 050: chunks (embeddings) and match_chunks. RLS must hold inside vector search.

create function pg_temp.vec(x real) returns extensions.vector language sql as $$
  select array_fill(x, array[768])::extensions.vector;
$$;

-- Fixture chunks, one per source (inserted as superuser; trigger copies project_id).
insert into public.chunks (source_type, source_id, content, embedding, embed_model) values
  ('chat', :chat_acme,   'acme chat chunk',   pg_temp.vec(0.1), 'nomic-embed-text'),
  ('note', :note_acme,   'acme note chunk',   pg_temp.vec(0.2), 'nomic-embed-text'),
  ('chat', :chat_bright, 'bright chat chunk', pg_temp.vec(0.1), 'nomic-embed-text'),
  ('note', :note_bright, 'bright note chunk', pg_temp.vec(0.2), 'nomic-embed-text'),
  ('chat', :chat_cross,  'exec cross chunk',  pg_temp.vec(0.1), 'nomic-embed-text');

select is((select project_id from public.chunks where content = 'bright chat chunk'), :bright::uuid,
  'project_id is copied from the source chat');

-- Client can't lie about project_id: trigger overwrites it.
select pg_temp.login(:c1_acme);
insert into public.chunks (source_type, source_id, project_id, content, embedding, embed_model)
  values ('chat', :chat_acme, :bright, 'spoofed project', pg_temp.vec(0.3), 'nomic-embed-text');
reset role;
select is((select project_id from public.chunks where content = 'spoofed project'), :acme::uuid,
  'spoofed project_id is overwritten with the real one');

-- Consultant
select pg_temp.login(:c1_acme);
select is((select count(*)::int from public.chunks where project_id = :bright), 0, 'consultant cannot read another project''s chunks');
select is((select count(*)::int from public.match_chunks(pg_temp.vec(0.1), array[:bright::uuid], 50)), 0,
  'consultant passing another project''s id to match_chunks gets nothing');
select is((select count(*)::int from public.match_chunks(pg_temp.vec(0.1), array[:acme::uuid, :bright::uuid], 50)
           where project_id = :bright), 0,
  'mixing own + foreign project ids still returns nothing from the foreign one');
select is((select count(*)::int from public.match_chunks(pg_temp.vec(0.1), null, 50)
           where project_id is distinct from :acme), 0,
  'null scope (everything) only returns chunks the consultant can read');
select is((select count(*)::int from public.match_chunks(pg_temp.vec(0.1), array[:acme::uuid], 50)), 3,
  'consultant retrieves own project chunks');
select is((select count(*)::int from public.match_chunks(pg_temp.vec(0.1), array[:acme::uuid], 50, 'other-model')), 0,
  'embed model filter excludes chunks from a different model');
-- Writes
select throws_ok($$ insert into public.chunks (source_type, source_id, content, embedding, embed_model) values ('chat', 'e0000000-0000-0000-0000-000000000002', 'x', array_fill(0.1::real, array[768])::extensions.vector, 'm') $$,
  '42501', null, 'cannot index someone else''s chat');
select throws_ok($$ insert into public.chunks (source_type, source_id, content, embedding, embed_model) values ('note', 'd0000000-0000-0000-0000-000000000001', 'x', array_fill(0.1::real, array[768])::extensions.vector, 'm') $$,
  '42501', null, 'consultant cannot index a note (no note write access)');
select results_eq($$ with d as (delete from public.chunks where source_id = 'd0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'consultant cannot delete note chunks');
reset role;

-- PM/SC: can browse all chunks via RLS (retrieval scoping happens in retrievalScope()).
select pg_temp.login(:pm_acme);
select is((select count(*)::int from public.match_chunks(pg_temp.vec(0.1), array[:bright::uuid], 50)), 2,
  'current PM can read other project chunks');
select is((select count(*)::int from public.match_chunks(pg_temp.vec(0.1), null, 50) where project_id is null), 0,
  'PM cannot retrieve exec cross-project chunks');
select results_eq($$ with d as (delete from public.chunks where source_id = 'd0000000-0000-0000-0000-000000000001' returning 1) select count(*)::int from d $$,
  $$ values (1) $$, 'PM can delete (re-embed) note chunks on own project');
reset role;

select pg_temp.login(:pm_past);
select is((select count(*)::int from public.match_chunks(pg_temp.vec(0.1), null, 50)), 0,
  'past-only PM retrieves nothing from current projects');
reset role;

select pg_temp.login(:exec);
select is((select count(*)::int from public.match_chunks(pg_temp.vec(0.1), null, 50) where project_id is null), 1,
  'exec retrieves cross-project chunks');
select is((select count(*)::int from public.match_chunks(pg_temp.vec(0.1), null, 50)), 5,
  'exec retrieves across all projects');
reset role;

-- Deleting a chat removes its chunks.
select pg_temp.login(:c1_acme);
delete from public.chats where id = :chat_acme;
reset role;
select is((select count(*)::int from public.chunks where source_id = :chat_acme), 0, 'deleting a chat deletes its chunks');

select * from finish();
rollback;
