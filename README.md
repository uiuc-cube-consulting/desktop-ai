<img src="public/favicon.svg" alt="CUBE logo" width="72" />

# CUBE Desktop AI

An internal AI assistant for CUBE Consulting at UIUC. It runs on each member's laptop and knows about your project: its notes, earlier chats, and its Google Drive folder.

**CUBE members: to install the app, follow [docs/INSTALL.md](docs/INSTALL.md).** The rest of this page is for developers.

![CUBE Desktop AI: a project chat with an answer that cites project notes and earlier chats](docs/screenshots/chat.png)

<sub>A PM's project chat: the header shows where the chat is filed, your role and what the AI searches; citations link to the source cards; the sidebar pill shows the model running locally. More screens in [docs/screenshots](docs/screenshots/). Seeded fake data.</sub>

## Why it exists

CUBE consultants work under client NDAs, so they can't paste client material into ChatGPT, Claude, or any other hosted AI service.

This app runs the language model **locally on each laptop**: Qwen, through [Ollama](https://ollama.com). **Prompts and client documents are never sent to an AI provider.** Shared memory (project chats and notes) is stored in CUBE's own Supabase project, and the database itself decides who can see what, based on each person's role.

For the exact list of what leaves the laptop, see [docs/PRIVACY.md](docs/PRIVACY.md).

## What it does

| Feature | What you get |
|---|---|
| Project chat | Chats are filed under semester → project and shared with your project team |
| Answers with sources | Each answer cites project notes, earlier chats and Drive files as `[1]`, `[2]`, with clickable source cards |
| Live Google Drive search | Searches your project's Drive folder with **your own** Google permissions |
| Project info | PMs and SCs keep notes on overview, scope, contacts and decisions, and the assistant uses them |
| Prompt templates | Type `/` for consulting templates: meeting notes, client email, market sizing, SWOT, deck outline |
| Role-based access | Execs see everything, PMs and SCs browse everything (read only), consultants see their own projects. [Details](docs/ACCESS_MODEL.md) |
| Auto-update | The app and the models update themselves |

## Stack

| Layer | Tech |
|---|---|
| Desktop app | Tauri v2 (Rust) + React + TypeScript + Vite + Tailwind, shadcn/ui (Radix) components themed to CUBE's palette |
| Model | Ollama on the laptop: `qwen3:8b` (or `qwen3:4b` under 16 GB of RAM), `nomic-embed-text` for embeddings |
| Shared storage | Supabase: Postgres + pgvector + Auth, with Row-Level Security |
| Documents | Google Drive API, read live with the user's own OAuth token |
| Releases | GitHub Actions + `tauri-plugin-updater`, with update bundles served from a public Supabase Storage bucket |

## Design system

CUBE's palette and Archivo type are defined as tokens in `src/styles/tokens.css`. The shared components live in `src/components/`. Before building UI, read [docs/UI_GUIDELINES.md](docs/UI_GUIDELINES.md) (five minutes) and open the dev-only UI gallery at `http://localhost:1420/dev/ui`.

## Quick start (developers)

You need Node 22+, Rust, Docker, the Supabase CLI and Ollama. [SETUP.md](SETUP.md) has every step.

```bash
npm install
supabase start                  # local Postgres + Auth, applies migrations + seed
cp .env.example .env.local      # paste the local anon key; set VITE_ENABLE_DEV_LOGIN=true
npm run tauri dev               # opens the app
```

Sign in with a seeded user, for example `c1.acme@cube.test` (consultant) or `pm.acme@cube.test` (PM). The password for all of them is `password123`.

```bash
npm run typecheck && npm run lint && npm test   # TypeScript checks + unit tests
npm run test:db                                 # RLS tests (pgTAP), needs `supabase start`
npm run test:e2e                                # layout checks in WebKit + Chromium (Playwright)
```

## Project structure

```
src/
  App.tsx                    app shell: sidebar + main view
  lib/                       shared code: Supabase client, Ollama client, config, auth, types
  features/
    README.md                roadmap: every feature, its owner and status
    01-chat/                 project chat UI, streaming, sidebar
    02-rag/                  retrieval, prompt building, indexing, source cards
    03-drive-search/         live Google Drive search
    04-project-notes/        "Project info" tab
    05-prompt-templates/     "/" templates
    06-setup-and-models/     first run, models, settings, auto-update
    1x-*/                    team features: SPEC.md only, each linked from a GitHub issue
src-tauri/                   Rust: keychain, OAuth loopback, system info, Drive cache
supabase/
  migrations/                schema, access helpers, RLS, allowlist, RAG search, defaults
  tests/                     pgTAP RLS tests
  seed.sql                   fake local dev data
scripts/                     secret scanner, release helpers
.github/                     CI, release workflow, issue/PR templates
docs/                        architecture, access model, data model, decisions, privacy, ...
```

## Docs

| Doc | For |
|---|---|
| [SETUP.md](SETUP.md) | Getting from a fresh clone to a running app, plus creating the Supabase and Google projects |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Picking up an issue, branches, PRs, tests |
| [src/features/README.md](src/features/README.md) | Feature roadmap and status |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the pieces fit, and what happens when you send a message |
| [docs/ACCESS_MODEL.md](docs/ACCESS_MODEL.md) | Who can see what, in plain English (for execs) |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Every table, its columns and its RLS policies |
| [docs/PRIVACY.md](docs/PRIVACY.md) | Exactly what leaves the laptop (for NDA checks) |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Why things are the way they are |
| [docs/RELEASING.md](docs/RELEASING.md) | Cutting a release, signing, changing the model for everyone |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Ollama not running, slow model, Drive auth expired, ... |
