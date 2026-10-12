-- CUBE Desktop AI: core schema.
-- Org structure: semester -> project -> members (pm / sc / consultant). `exec` is global on profiles.
-- RLS policies live in 20261011000003_rls.sql. Read docs/DATA_MODEL.md before changing anything here.

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.project_role as enum ('pm', 'sc', 'consultant');
create type public.project_status as enum ('active', 'completed', 'archived');
create type public.note_category as enum ('overview', 'client_context', 'scope', 'decisions', 'contacts', 'other');
create type public.message_role as enum ('user', 'assistant', 'system');
create type public.chunk_source as enum ('chat', 'note');
create type public.template_scope as enum ('global', 'project');

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------

-- Only emails on this list can sign up. Managed by execs.
create table public.allowed_emails (
  email text primary key check (email = lower(email)),
  -- Lets the very first exec be bootstrapped without touching profiles by hand.
  grant_exec boolean not null default false,
  note text,
  added_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  is_exec boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Org structure
-- ---------------------------------------------------------------------------
create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,            -- e.g. "Fall 2026"
  starts_on date not null,
  ends_on date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_on > starts_on)
);
-- At most one current semester.
create unique index semesters_one_current on public.semesters (is_current) where is_current;

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete restrict,
  name text not null,
  client_name text,
  description text,
  status public.project_status not null default 'active',
  drive_folder_id text,                  -- Google Drive folder ID (the part after /folders/ in the URL)
  created_at timestamptz not null default now(),
  unique (semester_id, name)
);
create index projects_semester_idx on public.projects (semester_id);

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.project_role not null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index project_members_user_idx on public.project_members (user_id);
-- At most one PM per project.
create unique index project_members_one_pm on public.project_members (project_id) where role = 'pm';

-- At most two SCs per project. (A unique index can't count to 2, so use a trigger.)
create function public.enforce_sc_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.role = 'sc' and (
    select count(*) from public.project_members m
    where m.project_id = new.project_id and m.role = 'sc' and m.user_id <> new.user_id
  ) >= 2 then
    raise exception 'A project can have at most 2 SCs' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger project_members_sc_limit
  before insert or update on public.project_members
  for each row execute function public.enforce_sc_limit();

-- ---------------------------------------------------------------------------
-- Project knowledge (manual notes)
-- ---------------------------------------------------------------------------
create table public.project_notes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  body text not null default '',         -- markdown
  category public.note_category not null default 'other',
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index project_notes_project_idx on public.project_notes (project_id);

-- ---------------------------------------------------------------------------
-- Chats
-- ---------------------------------------------------------------------------
create table public.chats (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  -- null = exec-only cross-project chat. Enforced by trigger below + RLS.
  project_id uuid references public.projects (id) on delete cascade,
  title text not null default 'New chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index chats_project_idx on public.chats (project_id, updated_at desc);
create index chats_owner_idx on public.chats (owner_id, updated_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats (id) on delete cascade,
  role public.message_role not null,
  content text not null,
  sources jsonb not null default '[]'::jsonb,   -- citations shown as source cards, see src/lib/types.ts
  model text,
  created_at timestamptz not null default now()
);
create index messages_chat_idx on public.messages (chat_id, created_at);

-- ---------------------------------------------------------------------------
-- Prompt templates and remote config
-- ---------------------------------------------------------------------------
create table public.prompt_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  body text not null,                    -- uses {{placeholders}}
  scope public.template_scope not null default 'global',
  project_id uuid references public.projects (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check ((scope = 'global' and project_id is null) or (scope = 'project' and project_id is not null))
);

-- Remote config read by every app on launch (model names, minimum app version, ...).
create table public.app_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Housekeeping triggers
-- ---------------------------------------------------------------------------
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger chats_touch before update on public.chats
  for each row execute function public.touch_updated_at();
create trigger project_notes_touch before update on public.project_notes
  for each row execute function public.touch_updated_at();
create trigger app_config_touch before update on public.app_config
  for each row execute function public.touch_updated_at();

-- A new message bumps its chat to the top of the sidebar. SECURITY DEFINER because the
-- message author is the chat owner anyway (RLS on messages already checked that).
create function public.bump_chat_on_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.chats set updated_at = now() where id = new.chat_id;
  return new;
end $$;
create trigger messages_bump_chat after insert on public.messages
  for each row execute function public.bump_chat_on_message();
