# Architecture

## The big picture

```mermaid
flowchart LR
  subgraph Laptop["Member's laptop"]
    UI["CUBE Desktop AI<br/>(Tauri: React UI + thin Rust layer)"]
    OL["Ollama<br/>qwen3 chat model<br/>nomic-embed-text"]
    KC[("OS keychain<br/>session + Google refresh token")]
    DC[("App data dir<br/>Drive text cache")]
    UI -- "prompts, embeddings<br/>(localhost:11434)" --> OL
    UI --- KC
    UI --- DC
  end

  subgraph Supabase["CUBE's Supabase project"]
    AUTH["Auth<br/>(Google ID token, allowlist hook)"]
    PG[("Postgres + pgvector<br/>RLS on every table")]
    ST[("Storage: app-releases<br/>(public, update files only)")]
  end

  subgraph Google
    GA["Google OAuth"]
    GD["Google Drive API"]
  end

  UI -- "sign in (PKCE, loopback)" --> GA
  UI -- "ID token" --> AUTH
  UI -- "chats, notes, chunk vectors<br/>(anon key + user JWT)" --> PG
  UI -- "search + export<br/>(user's own token)" --> GD
  UI -- "check for updates" --> ST
```

| Piece | Where | Responsibility |
|---|---|---|
| React UI | `src/` | Everything the user sees. All product logic lives in TypeScript. |
| Rust layer | `src-tauri/src/` | Only what a webview can't do safely: OS keychain, OAuth loopback listener, RAM detection, disk cache. |
| Ollama | Installed separately on each laptop | Runs the chat model and the embedding model. The app never bundles it. |
| Supabase | CUBE's own project | Users, org structure, chats, messages, notes, templates, config, embeddings. RLS enforces access. |
| Google Drive | Google | Client documents. Read live, as the signed-in user. |

## Lifecycle of one chat message

```mermaid
sequenceDiagram
  autonumber
  participant U as User
  participant App as App (laptop)
  participant O as Ollama (laptop)
  participant S as Supabase
  participant D as Google Drive

  U->>App: types a question in a project chat
  App->>S: insert message (role=user)
  par project memory
    App->>O: embed(question)  [nomic-embed-text]
    O-->>App: 768-dim vector
    App->>S: rpc match_chunks(vector, [project_id])  (RLS applies)
    S-->>App: top chunks from this project's chats + notes
  and live Drive
    App->>O: rewrite question → 2–3 keyword queries
    App->>D: files.list fullText contains … in project folder tree
    D-->>App: top files
    App->>D: export Docs/Sheets/Slides as text (or read disk cache)
  end
  App->>App: rank, trim to budget, number sources [1]..[n]
  App->>O: chat(system prompt + history + <sources> + question), streaming
  O-->>App: tokens…
  App-->>U: streamed answer + source cards
  App->>S: insert message (role=assistant, sources=[…])
  App->>O: embed(Q + A chunks)   (background)
  App->>S: insert chunks (project_id set by DB trigger)
```

Code for each step:

| Step | File |
|---|---|
| Send / stream / stop / regenerate | `src/features/01-chat/useChat.ts` |
| Decide what to search | `src/features/02-rag/retrievalScope.ts` + `match_chunks` in `supabase/migrations/20261011000005_rag.sql` |
| Vector search | `src/features/02-rag/retrieve.ts` |
| Drive search | `src/features/03-drive-search/driveSearch.ts` |
| Prompt + sources | `src/features/02-rag/buildPrompt.ts`, `src/lib/prompts/system.ts` |
| Indexing after reply | `src/features/02-rag/indexer.ts` |

## Where each kind of data lives, and why

| Data | Lives in | Why |
|---|---|---|
| Your prompts while generating | Laptop memory → Ollama on the laptop | NDA: never sent to an AI provider |
| Chats and messages | Supabase `chats`, `messages` | Shared project memory across the team and across semesters |
| Manual project notes | Supabase `project_notes` | Shared context PMs and SCs curate for the assistant |
| Embeddings of chats and notes | Supabase `chunks` (vector + text) | Lets anyone on the project find past work by meaning. Computed **on the laptop**. |
| Client documents | **Google Drive only** | Already access-controlled per person. Copying them would create a second, weaker copy. |
| Extracted Drive text | Laptop disk cache (app data dir) | Speed. Keyed by file ID + modified time, never uploaded. |
| Supabase session + Google refresh token | OS keychain | Not readable by other apps the way localStorage is |
| Model names, minimum version | Supabase `app_config` | Execs change one row and everyone updates |
| App update files | Public Supabase Storage bucket `app-releases` | The GitHub repo is private, so the updater can't read GitHub release assets |

## Security boundaries

1. **Row-Level Security** is the boundary for shared data. The app only has the anon key. Helpers (`is_exec`, `is_lead`, `is_project_member`, …) are `SECURITY DEFINER` with a fixed `search_path`, and only answer questions about the caller. Vector search (`match_chunks`) is `SECURITY INVOKER`, so RLS still applies inside it.
2. **Google's own permissions** are the boundary for documents. Every Drive call uses the user's own token.
3. **Tauri capabilities** (`src-tauri/capabilities/default.json`) limit which hosts the native HTTP client may call and which URLs the app may open.
4. **Content Security Policy** in `tauri.conf.json` limits what the webview can connect to.
