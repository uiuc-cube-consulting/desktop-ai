<img src="src/assets/cube-logo.png" alt="CUBE logo" width="72" />

# CUBE Desktop AI

An internal AI assistant for CUBE Consulting at UIUC. It runs on each member's laptop and knows about your project: its notes, earlier chats, and its Google Drive folder.

CUBE consultants work under client NDAs, so they can't paste client material into ChatGPT, Claude or any other hosted AI service. This app runs the language model **on the laptop** (Qwen, through [Ollama](https://ollama.com)), so **prompts and client documents are never sent to an AI provider**. Project chats and notes are shared through CUBE's own Supabase database, which decides who can see what based on each person's role. The exact list of what leaves the laptop is in [docs/PRIVACY.md](docs/PRIVACY.md).

**CUBE members: to install the app, follow [docs/INSTALL.md](docs/INSTALL.md)**, and read [what's private and what's shared](docs/WHATS_SHARED.md). The rest of this page is for developers.

Questions about sign-in, sharing, sources or updates? See the [member FAQ](docs/FAQ.md).

![CUBE Desktop AI: a project chat with an answer that cites project notes and earlier chats](docs/screenshots/chat.png)

<sub>A PM's project chat: the header shows where the chat is filed, your role and what the AI searches; citations link to the source cards. Seeded fake data.</sub>

**Contents:** [What it does](#what-it-does) · [1. Install the tools](#1-install-the-tools) · [2. Get the code](#2-get-the-code) · [3. Start the local database](#3-start-the-local-database) · [4. Configure](#4-configure) · [5. Get the AI models](#5-get-the-ai-models) · [6. Run it](#6-run-it) · [Test logins](#test-logins-local-only) · [Running tests](#running-tests) · [Troubleshooting](#troubleshooting) · [Project structure](#project-structure) · [Docs](#docs)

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

Stack: Tauri v2 (Rust) + React + TypeScript + Vite + Tailwind for the desktop app, Ollama on the laptop for the model, Supabase (Postgres + pgvector + Auth, with Row-Level Security) for shared data. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

# Local setup

These steps take you from a new laptop to the app running against a **local** database with fake test data. Plan on about an hour, mostly downloads. Nothing here touches CUBE's real (production) data.

Commands are for **Terminal** on macOS and **PowerShell** on Windows (not WSL: the app is a native Windows build).

## 1. Install the tools

| Tool | Why |
|---|---|
| Git | Get the code |
| Node.js **22 or newer** (CI uses 22) | Build the app's interface and run the tests |
| Rust (rustup) | Build the desktop app (Tauri) |
| Docker Desktop | Runs the local Supabase database |
| Supabase CLI | Starts and resets the local database |
| Ollama | Runs the AI model on your laptop |

### macOS

1. **Apple's command line tools** (includes Git and the C compiler Rust needs):
   ```bash
   xcode-select --install
   ```
2. **Homebrew** (a package manager), if you don't have it: follow https://brew.sh.
3. **Node.js:**
   ```bash
   brew install node@22
   brew link --overwrite node@22
   ```
   Or use the installer from https://nodejs.org (LTS). Any version 22 or newer works.
4. **Rust:**
   ```bash
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   ```
   Accept the defaults, then **open a new Terminal window** so `cargo` is on your PATH.
5. **Docker Desktop:** download from https://www.docker.com/products/docker-desktop (pick Apple Silicon or Intel), open it once, and accept the terms. Then in **Settings → General**, turn on **Start Docker Desktop when you sign in to your computer**, so the database is always available.
6. **Supabase CLI:**
   ```bash
   brew install supabase/tap/supabase
   ```
7. **Ollama:** download the Mac app from https://ollama.com/download, move it to Applications and open it. It runs in the menu bar.

### Windows 10/11

Use **PowerShell**. Steps marked *(admin)* need "Run as administrator".

1. **Git:**
   ```powershell
   winget install --id Git.Git -e
   ```
   During setup, keep the default line endings. The repo's `.gitattributes` keeps files as LF either way.
2. **Node.js:**
   ```powershell
   winget install --id OpenJS.NodeJS.LTS -e
   ```
   Or use the installer from https://nodejs.org (LTS). Any version 22 or newer works.
3. **Visual Studio C++ Build Tools** (Rust needs them to link): download "Build Tools for Visual Studio" from https://visualstudio.microsoft.com/visual-cpp-build-tools/. In the installer, tick **Desktop development with C++** (it includes the MSVC compiler and the Windows SDK) and install. Or, *(admin)*:
   ```powershell
   winget install --id Microsoft.VisualStudio.2022.BuildTools -e --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
   ```
4. **Rust (MSVC toolchain):** download and run `rustup-init.exe` from https://rustup.rs and accept the default host (`x86_64-pc-windows-msvc`). Open a new PowerShell window, then check that the active toolchain ends in `-msvc`, not `-gnu`:
   ```powershell
   rustup show
   ```
5. **WSL2** *(admin)*. Docker needs it:
   ```powershell
   wsl --install
   ```
   Restart when it asks.
6. **Docker Desktop:** download from https://www.docker.com/products/docker-desktop and install with **Use WSL 2 instead of Hyper-V** ticked. Open it once and accept the terms. In **Settings → General**, keep **Use the WSL 2 based engine** on and turn on **Start Docker Desktop when you sign in to your computer**.
7. **Supabase CLI** (through Scoop, a package manager):
   ```powershell
   Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
   irm get.scoop.sh | iex
   scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
   scoop install supabase
   ```
8. **Ollama:** download the Windows installer from https://ollama.com/download/windows. It runs in the system tray.
9. **WebView2** is already installed on Windows 11 and updated Windows 10. If the app later says it's missing, install the Evergreen Bootstrapper from https://developer.microsoft.com/microsoft-edge/webview2/.

### Check everything is installed

Run these (in a **new** terminal window). Each should print a version, not "command not found":

```bash
git --version
node -v               # v22.12.0 or newer
npm -v
cargo --version
docker info           # prints details only while Docker Desktop is running
supabase --version
ollama --version
```

## 2. Get the code

```bash
git clone https://github.com/uiuc-cube-consulting/desktop-ai.git
cd desktop-ai
npm install
```

`npm install` also installs a pre-commit check that stops you committing secrets.

## 3. Start the local database

1. **Open Docker Desktop** and wait until it says **Engine running** (the whale icon in the menu bar or tray stops animating). `docker info` should now print details.
2. In the `desktop-ai` folder:
   ```bash
   supabase start
   ```
   The first run downloads the Supabase images (a few GB, several minutes). When it finishes it prints the local URLs and keys.
3. Load the test data:
   ```bash
   supabase db reset
   ```
   This re-creates the local database from `supabase/migrations/` and loads `supabase/seed.sql`: the [test accounts](#test-logins-local-only) and demo projects (Acme Retail, Brightside Health, Corner Cafe). **It wipes all local data**, so run it again whenever you want a clean slate, and don't run it if you have local data you want to keep. It only ever touches the local database.

Local Supabase Studio (a web UI for the database) is at http://127.0.0.1:54323. `supabase stop` shuts everything down; your data is kept for the next `supabase start`.

## 4. Configure

Create your local config from the example:

```bash
cp .env.example .env.local                # macOS
Copy-Item .env.example .env.local         # Windows (PowerShell)
```

Print the local values:

```bash
supabase status -o env
```

Open `.env.local` in an editor and set:

| In `.env.local` | Value | From `supabase status -o env` |
|---|---|---|
| `VITE_SUPABASE_URL` | `http://127.0.0.1:54321` | `API_URL` |
| `VITE_SUPABASE_ANON_KEY` | the long key starting `eyJ…` | `ANON_KEY` |
| `VITE_ENABLE_DEV_LOGIN` | `true` (remove the `#` at the start of the line) | — |

Leave `VITE_GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_SECRET` as they are. Locally you sign in with the [test accounts](#test-logins-local-only); Google sign-in needs a real Google Cloud project ([SETUP.md](SETUP.md#one-time-setup-of-a-hosted-environment-staging-or-production)(SETUP.md#one-time-setup-of-a-hosted-environment-staging-or-production)).

> [!CAUTION]
> **Never use `SERVICE_ROLE_KEY` or `SECRET_KEY` in the app.** They bypass every access rule, and anything in `.env.local` is built into the app. Only the anon key goes in env files. `.env.local` is git-ignored; never commit it.

Every variable is explained in [.env.example](.env.example).

## 5. Get the AI models

Make sure Ollama is running (the menu bar or tray icon), then:

```bash
ollama pull qwen3:8b            # the chat model, about 5.2 GB
ollama pull nomic-embed-text    # the search (embedding) model, about 270 MB
```

On a laptop with **less than 16 GB of RAM**, the app uses the smaller chat model instead:

```bash
ollama pull qwen3:4b            # about 2.5 GB
```

The big download takes roughly 5–10 minutes on fast campus Wi-Fi, and 30 minutes or more on a slow connection. If you skip this step, the app's setup screen downloads the models for you. Check what's installed with `ollama list`.

These are the defaults in `app_config` ([`supabase/migrations/20261011000006_defaults.sql`](supabase/migrations/20261011000006_defaults.sql)); execs can change them for everyone in **Admin → App settings**.

## 6. Run it

```bash
npm run tauri dev
```

The **first** run downloads and compiles the Rust side, which takes 1–10 minutes depending on the laptop. After that it starts in seconds, and the window reloads by itself when you change code. On macOS the app may ask for access to your keychain (where it keeps your sign-in): click **Always Allow**.

What you should see:
1. The **Set up CUBE Desktop AI** window: "Check this computer" and "Ollama runs the model locally" turn green.
2. Under **Sign in**, a dashed **Developer sign-in** box. The first time, sign in as the Acme PM: `pm.acme@cube.test` / `password123` (select and retype the pre-filled boxes), and click **Sign in**. Don't use "Sign in with Google" locally.
3. The models are checked (or downloaded), then **Start using CUBE AI**, a short tour, and the app with your projects in the sidebar.
4. Open **Acme Retail Expansion → Project info** once. This indexes the seeded notes so the assistant can find them. (Notes written in the app are indexed when they're saved; the seeded ones only get indexed when a PM, SC or exec opens this tab.)
5. Start a chat in Acme and ask "How many stores does Acme want to open, and by when?". You get "5 stores in Champaign-Urbana by 2028", citing the **Engagement overview** note as a numbered source card.

To try other roles, sign out (your name at the bottom-left → **Sign out**) and sign in with another [test account](#test-logins-local-only).

To work only on the interface, `npm run dev` serves it in a browser at http://localhost:1420. Google sign-in, the keychain and the Drive cache only work in the desktop app, and the browser forgets your sign-in when you reload. The **UI gallery** with every component is at http://localhost:1420/dev/ui.

## Test logins (local only)

Every account below signs in with the password **`password123`**. All ten were checked against a freshly seeded local database.

| Email | Role | What it can see and do |
|---|---|---|
| `exec@cube.test` | Exec | Every project and chat (all semesters), cross-project chats, can edit any project's notes, and **Admin** (people, projects and teams, semesters, app settings). Not on a project team, so projects are under **Browse all projects**. |
| `pm.acme@cube.test` | PM, Acme Retail Expansion | Acme's chats and notes, **edits Acme's notes**. As a current lead, browses every other project read-only. |
| `sc.acme@cube.test` | SC, Acme Retail Expansion | Same as the Acme PM. |
| `c1.acme@cube.test` | Consultant, Acme | Only Acme: its chats and notes (read-only notes). Starts chats in Acme. |
| `c2.acme@cube.test` | Consultant, Acme | Same as `c1.acme`. |
| `pm.bright@cube.test` | PM, Brightside Health App | Brightside's chats and notes, edits Brightside's notes, browses other projects read-only. |
| `sc.bright@cube.test` | SC, Brightside Health App | Same as the Brightside PM. |
| `c1.bright@cube.test` | Consultant, Brightside (+ past Corner Cafe) | Brightside, plus the past-semester Corner Cafe project. |
| `c2.bright@cube.test` | Consultant, Brightside | Only Brightside. |
| `pm.past@cube.test` | PM on a **past** project only | Only Corner Cafe (last semester). Being a PM on a past project gives no browse or edit rights now. |

- On a fresh database, open each project's **Project info** tab once as a PM, SC or exec, so the seeded notes are indexed for answers (see [step 6](#6-run-it)).
- These accounts exist **only in your local database**, created by `supabase/seed.sql`. They don't exist in staging or production, where everyone signs in with Google.
- The **Developer sign-in** box only appears in **development builds** (`npm run tauri dev` / `npm run dev`) pointed at a local Supabase, with `VITE_ENABLE_DEV_LOGIN=true`. Release builds never show it, whatever `.env.local` says (`devLoginEnabled()` in [`src/lib/env.ts`](src/lib/env.ts)).
- The full rules are in [docs/ACCESS_MODEL.md](docs/ACCESS_MODEL.md).

## Running tests

```bash
npm run typecheck     # TypeScript
npm run lint          # ESLint + Prettier + the raw-color check (npm run format fixes formatting)
npm test              # unit tests (Vitest); no network, Ollama or database needed
npm run test:db       # database access tests (pgTAP); needs `supabase start`
npm run test:e2e      # layout checks in WebKit + Chromium (Playwright)
```

- `npm run test:db` runs against your local database. Some tests count rows, so run `supabase db reset` first if you've added your own local data.
- Before the first `npm run test:e2e`, install the browsers: `npx playwright install webkit chromium`.
- CI runs all of these on every pull request, plus `cargo clippy`, a Windows build, and a check that `src/lib/database.types.ts` matches the migrations. After changing a migration: `supabase db reset`, then `npm run db:types`, and commit both.

## Troubleshooting

More, including problems members hit with installed builds, in [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

**"Cannot connect to the Docker daemon" / "Is the docker daemon running?"**
Docker Desktop isn't running. Open it, wait for **Engine running**, then run `supabase start` again. Turn on **Start Docker Desktop when you sign in** (Settings → General) so it doesn't happen again.

**"Can't reach the local database" / "Load failed" / "Failed to fetch" when signing in**
The local Supabase isn't running. Start Docker Desktop, then `supabase start`. Check `supabase status`: `API_URL` should be `http://127.0.0.1:54321`, the same as `VITE_SUPABASE_URL` in `.env.local`. If you changed `.env.local`, stop the app (Ctrl+C) and run `npm run tauri dev` again.

**Answers say "I don't know" about things that are in the seeded notes**
The seeded notes haven't been indexed yet. Sign in as a PM, SC or exec (e.g. `pm.acme@cube.test`) and open that project's **Project info** tab once. A `supabase db reset` clears the index, so do this again after each reset.

**macOS: "Platform secure storage failure" or a keychain prompt every time**
The app keeps your sign-in in the macOS keychain. The first run of each new build asks for access: click **Always Allow**. The prompt can't appear while the screen is locked or asleep ("In dark wake, no UI possible"), so unlock and restart `npm run tauri dev`.

**"Invalid login credentials" / "Wrong email or password"**
- **Retype the password** by hand: select everything in the box, delete it, type `password123`. The box comes pre-filled, so typing on top of it doubles the text. Check Caps Lock, and that there's no space after the email.
- Check the app points at **local**, not staging: `VITE_SUPABASE_URL` in `.env.local` must be `http://127.0.0.1:54321`, and you must have started it with `npm run tauri dev` (not `tauri:dev:staging`). Settings → Environment says **Local**.
- If the accounts are missing (a new or reset database without the seed), run `supabase db reset`. This wipes local data.

**No "Developer sign-in" box**
`VITE_ENABLE_DEV_LOGIN=true` is missing from `.env.local` (or still commented out with `#`), `VITE_SUPABASE_URL` isn't a local address, or you're running a release build. Fix `.env.local` and restart `npm run tauri dev`.

**"The local AI isn't responding" / Ollama not running**
Open the Ollama app (menu bar on macOS, system tray on Windows). Check with `curl http://localhost:11434/api/version`. If a model is missing, `ollama pull qwen3:8b` and `ollama pull nomic-embed-text`.

**Answers are very slow**
The first answer after starting is slow while the model loads into memory. If every answer is slow, the laptop is probably short on RAM: close other apps, or use `qwen3:4b` (the app picks it automatically under 16 GB). Settings shows the speed in tokens per second.

**macOS: an old installed version opens, or `tauri build` fails with "Resource busy"**
A **CUBE Desktop AI** disk image from an earlier install is still mounted. Eject it in Finder (or `hdiutil detach "/Volumes/CUBE Desktop AI"`), and quit any installed copy of the app before running `npm run tauri dev`, so you're looking at your dev build.

**First `npm run tauri dev` fails with a Rust or linker error**
- macOS: run `xcode-select --install`, then try again.
- Windows: "link.exe not found" means the **Desktop development with C++** workload is missing, or Rust uses the `-gnu` toolchain. Install the Build Tools (step 3) and run `rustup default stable-x86_64-pc-windows-msvc`.

**Windows-specific**
- *"npm.ps1 cannot be loaded because running scripts is disabled"*: run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.
- Run the repo from **PowerShell** in a normal Windows folder (e.g. `C:\Users\you\code\desktop-ai`), not inside WSL. WSL is only for Docker.
- `supabase start` hangs or fails: open Docker Desktop and check that **Use the WSL 2 based engine** is on, and that `wsl --status` shows version 2.
- Windows Firewall may ask about the app on first Google sign-in (it listens on `127.0.0.1` ports 53682–53685). **Allow** is safe.
- Sign-in tokens live in **Credential Manager → Windows Credentials** under `org.cubeconsulting.desktop-ai`. Several `…#1`, `…#2` entries are expected.
- Prettier complains about every file after cloning: Git converted line endings. Run `git config core.autocrlf false`, then `git rm --cached -r . && git reset --hard` (this discards local changes).
- *"WebView2 is missing"*: install the Evergreen Bootstrapper (see step 9).

## Project structure

```
src/
  App.tsx                    app shell: sidebar + main view
  assets/                    the CUBE logo
  components/                shared UI (ui/ = shadcn/Radix primitives); see docs/UI_GUIDELINES.md
  lib/                       shared code: Supabase client, Ollama client, config, auth, types
  features/
    README.md                roadmap: every feature, its owner and status
    01-chat/                 project chat UI, streaming, sidebar
    02-rag/                  retrieval, prompt building, indexing, source cards
    03-drive-search/         live Google Drive search
    04-project-notes/        "Project info" tab
    05-prompt-templates/     "/" templates
    06-setup-and-models/     first run, sign-in, models, settings, auto-update
    11-admin-console/        exec Admin
    1x-…, 2x-…               more features: SPEC.md first, then code (see CONTRIBUTING.md)
  dev/                       the dev-only UI gallery (/dev/ui)
src-tauri/                   Rust: keychain, OAuth loopback, system info, Drive cache, file extraction
supabase/
  migrations/                schema, access helpers, RLS, allowlist, RAG search, defaults
  tests/                     pgTAP access tests
  seed.sql                   fake local test data (test accounts, demo projects)
e2e/                         Playwright layout tests
scripts/                     secret scanner, release helpers
.github/                     CI, release workflow, issue and PR templates
docs/                        architecture, access model, privacy, releasing, ...
```

## Docs

| Doc | For |
|---|---|
| [CONTRIBUTING.md](CONTRIBUTING.md) | Picking up a feature, branches, PRs, the PR checklist |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the pieces fit, and what happens when you send a message |
| [docs/ACCESS_MODEL.md](docs/ACCESS_MODEL.md) | Who can see what, in plain English |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Every table, its columns and its RLS policies |
| [docs/WHATS_SHARED.md](docs/WHATS_SHARED.md) | What's private and what's shared, for members |
| [docs/PRIVACY.md](docs/PRIVACY.md) | Exactly what leaves the laptop (for NDA checks) |
| [docs/UI_GUIDELINES.md](docs/UI_GUIDELINES.md) | Colors, type, components and the rules for new screens |
| [docs/RELEASING.md](docs/RELEASING.md) | Cutting a release, signing, changing the model for everyone |
| [SETUP.md](SETUP.md) | Local vs staging vs production, and the one-time setup of a hosted environment |
| [docs/MAINTAINER_TODO.md](docs/MAINTAINER_TODO.md) | Ops work that still needs doing (accounts, keys, real-world tests) |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Why things are the way they are |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | More problems and fixes |
| [docs/INSTALL.md](docs/INSTALL.md) | Installing a release (for members, not developers) |
| [docs/FAQ.md](docs/FAQ.md) | Member FAQ: sign-in, sharing, models, sources, updates |
