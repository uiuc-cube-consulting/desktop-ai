-- Retrieval (RAG) storage. Only embeddings of CHATS and MANUAL NOTES live here.
-- Client documents from Google Drive are never stored in Supabase (see docs/PRIVACY.md).

create table public.chunks (
  id uuid primary key default gen_random_uuid(),
  source_type public.chunk_source not null,
  source_id uuid not null,               -- chats.id or project_notes.id
  -- Copied from the source by trigger (never trusted from the client).
  -- null only for exec cross-project chats, which only execs can read.
  project_id uuid references public.projects (id) on delete cascade,
  content text not null,
  embedding extensions.vector(768) not null,
  embed_model text not null,
  created_at timestamptz not null default now()
);
create index chunks_source_idx on public.chunks (source_type, source_id);
create index chunks_project_idx on public.chunks (project_id);
create index chunks_embedding_hnsw on public.chunks
  using hnsw (embedding extensions.vector_cosine_ops);

-- Fill in project_id from the source row, and check the caller is allowed to index it.
create function public.chunks_set_project() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.source_type = 'chat' then
    select c.project_id into new.project_id from public.chats c where c.id = new.source_id;
    if not found then raise exception 'Unknown chat %', new.source_id; end if;
  else
    select n.project_id into new.project_id from public.project_notes n where n.id = new.source_id;
    if not found then raise exception 'Unknown note %', new.source_id; end if;
  end if;
  return new;
end $$;
create trigger chunks_set_project_trg
  before insert or update on public.chunks
  for each row execute function public.chunks_set_project();

-- Deleting a chat or note deletes its chunks (no FK because source_id is polymorphic).
create function public.delete_source_chunks() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.chunks c
  where c.source_id = old.id
    and c.source_type = (case when tg_table_name = 'chats' then 'chat' else 'note' end)::public.chunk_source;
  return old;
end $$;
create trigger chats_delete_chunks after delete on public.chats
  for each row execute function public.delete_source_chunks();
create trigger notes_delete_chunks after delete on public.project_notes
  for each row execute function public.delete_source_chunks();

-- If a chat is moved to another project, its chunks move with it.
create function public.chats_move_chunks() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.chunks set project_id = new.project_id
  where source_type = 'chat' and source_id = new.id;
  return new;
end $$;
create trigger chats_move_chunks_trg after update of project_id on public.chats
  for each row when (old.project_id is distinct from new.project_id)
  execute function public.chats_move_chunks();

alter table public.chunks enable row level security;
revoke all on public.chunks from anon;

-- Read: same as the source's project (cross-project chunks: execs only).
create policy chunks_select on public.chunks
  for select to authenticated using (
    (project_id is null and public.is_exec())
    or (project_id is not null and public.can_read_project(project_id))
  );
-- Write: only whoever may write the source (chat owner / note writer).
create policy chunks_insert on public.chunks
  for insert to authenticated with check (
    (source_type = 'chat' and exists (
      select 1 from public.chats c where c.id = source_id and c.owner_id = auth.uid()))
    or (source_type = 'note' and exists (
      select 1 from public.project_notes n where n.id = source_id
        and public.can_write_project_notes(n.project_id)))
  );
create policy chunks_delete on public.chunks
  for delete to authenticated using (
    (source_type = 'chat' and exists (
      select 1 from public.chats c where c.id = source_id and c.owner_id = auth.uid()))
    or (source_type = 'note' and exists (
      select 1 from public.project_notes n where n.id = source_id
        and public.can_write_project_notes(n.project_id)))
  );
-- No update policy: re-embedding = delete + insert.

-- Vector search. SECURITY INVOKER on purpose: RLS on chunks still applies, so passing a
-- project id you can't read returns nothing from that project.
-- project_ids = null means "everything I'm allowed to see" (used by exec cross-project chats).
-- Scoping policy lives in src/features/02-rag/retrievalScope.ts; see docs/DECISIONS.md.
create function public.match_chunks(
  query_embedding extensions.vector(768),
  project_ids uuid[] default null,
  match_count int default 8,
  filter_embed_model text default null
)
returns table (
  id uuid,
  source_type public.chunk_source,
  source_id uuid,
  project_id uuid,
  content text,
  similarity double precision
)
language sql stable security invoker set search_path = ''
as $$
  select c.id, c.source_type, c.source_id, c.project_id, c.content,
         1 - (c.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.chunks c
  where (project_ids is null or c.project_id = any (project_ids))
    and (filter_embed_model is null or c.embed_model = filter_embed_model)
  order by c.embedding operator(extensions.<=>) query_embedding
  limit least(greatest(match_count, 1), 50);
$$;

revoke execute on function public.match_chunks(extensions.vector, uuid[], int, text) from public, anon;
grant execute on function public.match_chunks(extensions.vector, uuid[], int, text) to authenticated;
