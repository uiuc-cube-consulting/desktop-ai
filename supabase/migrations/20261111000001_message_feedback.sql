-- Answer feedback (#13): a thumbs up / thumbs down, with an optional comment, on an assistant answer.
--
-- One row per (answer, person): a person's rating is theirs alone, so it lives in its own table
-- instead of a column on messages (messages can only be changed by the chat owner, and a column
-- would hold one value shared by everyone who reads the chat).
--
-- Who can do what (plain English in docs/ACCESS_MODEL.md, tests in supabase/tests/090_*):
--   * Anyone who can READ an assistant answer can rate it, as themselves. That includes teammates,
--     PMs/SCs browsing other projects, and execs, not just the chat owner.
--   * You can change or remove only your own rating. Nobody else can, execs included.
--   * You see only your own ratings. Execs can read everyone's (for the retrieval eval and audits).
--   * Removing a rating deletes the row (and its comment). There is no soft delete.

create table public.message_feedback (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- 1 = thumbs up, -1 = thumbs down
  rating smallint not null check (rating in (-1, 1)),
  -- Optional free text. The app only offers it on a thumbs down. It is never embedded or indexed.
  comment text check (comment is null or char_length(comment) <= 2000),
  created_at timestamptz not null default now(),
  -- One rating per person per answer: changing your mind updates the row, it never adds one.
  primary key (message_id, user_id)
);

alter table public.message_feedback enable row level security;

-- Read: your own ratings, or everyone's if you are an exec.
create policy message_feedback_select on public.message_feedback
  for select to authenticated using (
    (user_id = auth.uid() and public.is_active_user())
    or public.is_exec()
  );

-- Create: as yourself, on an assistant answer you can read.
-- The subquery on messages runs with the caller's RLS, so it inherits messages_select
-- (which in turn inherits chats_select): "can read the answer" is decided in one place.
create policy message_feedback_insert on public.message_feedback
  for insert to authenticated with check (
    user_id = auth.uid()
    and public.is_active_user()
    and exists (
      select 1 from public.messages m where m.id = message_id and m.role = 'assistant'
    )
  );

-- Change: only your own row, and it must still be an answer you can read.
create policy message_feedback_update on public.message_feedback
  for update to authenticated
  using (user_id = auth.uid() and public.is_active_user())
  with check (
    user_id = auth.uid()
    and public.is_active_user()
    and exists (
      select 1 from public.messages m where m.id = message_id and m.role = 'assistant'
    )
  );

-- Remove: only your own row. Deliberately does NOT require that you can still read the answer,
-- so someone who lost access to a project can still take their old rating back.
create policy message_feedback_delete on public.message_feedback
  for delete to authenticated using (user_id = auth.uid() and public.is_active_user());
