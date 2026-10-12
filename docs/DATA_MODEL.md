# Data model

All tables live in the `public` schema of CUBE's Supabase project. Migrations are in `supabase/migrations/`, applied in filename order. RLS is enabled on **every** table, and the `anon` role has **no** privileges at all.

Helper functions used by the policies (all `SECURITY DEFINER`, `STABLE`, `search_path = ''`, executable only by signed-in users):

| Helper | True when the caller… |
|---|---|
| `is_active_user()` | has a profile with `active = true` |
| `is_exec()` | is active and `is_exec = true` |
| `is_project_member(p)` | is active and has any role on project `p` |
| `is_project_lead(p)` | is active and is PM or SC on project `p` (any semester) |
| `is_lead()` | is active and is PM or SC on any project in the **current** semester |
| `can_read_project(p)` | `is_exec() or is_lead() or is_project_member(p)` |
| `can_write_project_notes(p)` | `is_exec() or is_project_lead(p)` |

## Tables

### `allowed_emails`
Sign-up allowlist.

| Column | Type | Notes |
|---|---|---|
| `email` | text PK | must be lower-case |
| `grant_exec` | bool | new profile becomes exec (bootstrapping) |
| `note`, `added_by`, `created_at` | | |

**RLS:** execs only (all operations).
**Used by:** `hook_before_user_created` (Auth hook, rejects sign-up), `handle_new_user` (only creates a profile if allowlisted).

### `profiles`
One per signed-up, allowlisted user. Created by the `on_auth_user_created` trigger.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK → `auth.users` | |
| `email` | text unique | |
| `full_name` | text | from Google |
| `is_exec` | bool | global exec flag |
| `active` | bool | false = sees nothing |
| `created_at` | timestamptz | |

**RLS:** select: self, or any active user (member directory). Update: self, or exec. The `profiles_guard` trigger stops non-execs changing `is_exec`, `active` or `email`. No insert/delete policies.

### `semesters`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `name` | text unique | "Fall 2026" |
| `starts_on`, `ends_on` | date | `ends_on > starts_on` |
| `is_current` | bool | partial unique index: at most one current |

**RLS:** select: active users. Write: execs.

### `projects`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `semester_id` | uuid → semesters | |
| `name` | text | unique per semester |
| `client_name`, `description` | text | |
| `status` | enum `active / completed / archived` | |
| `drive_folder_id` | text | ID from the Drive folder URL |
| `created_at` | timestamptz | |

**RLS:** select: `can_read_project(id)`. Write: execs.

### `project_members`
| Column | Type | Notes |
|---|---|---|
| `project_id` | uuid → projects | PK with `user_id` |
| `user_id` | uuid → profiles | |
| `role` | enum `pm / sc / consultant` | at most 1 PM (unique index), at most 2 SCs (trigger) |

**RLS:** select: `can_read_project(project_id)`. Write: execs.

### `project_notes`
Manual project knowledge ("Project info").

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `project_id` | uuid → projects | |
| `title` | text (1–200) | |
| `body` | text | markdown |
| `category` | enum `overview / client_context / scope / decisions / contacts / other` | |
| `created_by` | uuid → profiles | must equal caller on insert |
| `created_at`, `updated_at` | timestamptz | `updated_at` set by trigger |

**RLS:** select: `can_read_project`. Insert/update/delete: `can_write_project_notes`.

### `chats`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `owner_id` | uuid → profiles | defaults to caller |
| `project_id` | uuid → projects, **nullable** | null = exec cross-project chat |
| `title` | text | |
| `created_at`, `updated_at` | timestamptz | bumped by new messages |

**RLS:**
- select: own chats; cross-project chats if exec; otherwise `can_read_project(project_id)`
- insert: `owner_id = caller`, and either exec (any project or null) or a member of the project
- update: owner only, and the new `project_id` must satisfy the insert rule
- delete: owner only

**Trigger** `chats_enforce_filing`: a non-exec owner must have a `project_id`, and must be a member of that project. This holds even for dashboard or service-role writes.

### `messages`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `chat_id` | uuid → chats (cascade) | |
| `role` | enum `user / assistant / system` | |
| `content` | text | |
| `sources` | jsonb | citation cards, shape `Source[]` in `src/lib/types.ts` |
| `model` | text | which model wrote it |
| `created_at` | timestamptz | |

**RLS:** select: if the chat is visible. Insert/update/delete: only in your own chats.

### `chunks`
Embeddings for retrieval. **Only chats and notes**, never Drive files.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `source_type` | enum `chat / note` | |
| `source_id` | uuid | `chats.id` or `project_notes.id` |
| `project_id` | uuid → projects, nullable | **set by trigger from the source**. Client values are ignored. |
| `content` | text | the chunk text |
| `embedding` | vector(768) | HNSW index, cosine |
| `embed_model` | text | e.g. `nomic-embed-text`. Retrieval filters on it. |
| `created_at` | timestamptz | |

**RLS:** select: cross-project chunks for execs only, otherwise `can_read_project`. Insert/delete: chat owner (chat chunks) or note writer (note chunks). No update (re-embed = delete + insert).
**Triggers:** deleting a chat or note deletes its chunks; moving a chat moves its chunks.

**Function** `match_chunks(query_embedding, project_ids uuid[] = null, match_count int = 8, filter_embed_model text = null)`: `SECURITY INVOKER`, so RLS applies. `project_ids = null` means "everything I can read". Returns at most 50 rows.

### `prompt_templates`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `title`, `description` | text | |
| `body` | text | `{{placeholders}}` |
| `scope` | enum `global / project` | `project` requires `project_id` |
| `project_id` | uuid → projects, nullable | |
| `created_by` | uuid → profiles, nullable | null for built-ins |

**RLS:** select: global for any active user; project templates follow `can_read_project`. Insert: global → exec; project → `can_write_project_notes`. Update/delete: exec, or the creator if they can still write that project.

### `app_config`
Remote config. Key/value.

| Key | Default | Meaning |
|---|---|---|
| `chat_model` | `"qwen3:8b"` | chat model on machines with ≥ 16 GB RAM |
| `chat_model_small` | `"qwen3:4b"` | chat model under 16 GB |
| `small_model_max_ram_gb` | `16` | the RAM threshold |
| `embed_model` | `"nomic-embed-text"` | embedding model (must be 768-dim, see below) |
| `embed_dimensions` | `768` | informational; changing it needs a migration |
| `min_app_version` | `"0.1.0"` | older apps are blocked until they update |
| `retrieval_match_count` | `8` | chunks retrieved per question |
| `drive_max_files` | `3` | Drive files read per question |

**RLS:** select: active users. Write: execs.

> Changing `embed_model` to another **768-dim** model is safe: old chunks are ignored, and notes are re-embedded when a lead opens Project info. Old chat exchanges aren't re-embedded (open item in `02-rag/SPEC.md`). A model with a different dimension needs a migration to change `vector(768)`.
