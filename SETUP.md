# Setup

This guide takes you from a fresh clone to a running app. Part A is for every developer. Part B is done **once for the org** (Supabase project, Google Cloud project, first exec) and is usually handled by whoever owns the infrastructure.

## Part A: run it locally

### 1. Install tools

| Tool | Install | Check |
|---|---|---|
| Node 22+ | https://nodejs.org or `brew install node` | `node -v` |
| Rust | https://rustup.rs (`curl https://sh.rustup.rs -sSf \| sh`) | `cargo --version` |
| Tauri system deps | macOS: `xcode-select --install`. Windows: see [Windows](#windows-1011) below | |
| Docker Desktop | https://www.docker.com/products/docker-desktop | `docker info` |
| Supabase CLI | `brew install supabase/tap/supabase` (Windows: `scoop install supabase`) | `supabase --version` |
| Ollama | https://ollama.com/download | `curl localhost:11434/api/version` |

#### Windows 10/11

Everything above works on Windows; these are the Windows-specific steps, in order. Use **PowerShell** (not WSL) for the repo itself: the app is a native Windows build.

1. **Visual Studio C++ Build Tools.** Download "Build Tools for Visual Studio" from https://visualstudio.microsoft.com/visual-cpp-build-tools/. In the installer, tick **Desktop development with C++** (it includes the MSVC compiler and the Windows SDK). Rust can't link without it.
2. **Rust (MSVC toolchain).** Run `rustup-init.exe` from https://rustup.rs and accept the default host (`x86_64-pc-windows-msvc`). Check with `rustup show`: the active toolchain should end in `-msvc`, not `-gnu`.
3. **WebView2.** It's preinstalled on Windows 11 and on updated Windows 10. If `npm run tauri dev` says it's missing, install the "Evergreen Bootstrapper" from https://developer.microsoft.com/microsoft-edge/webview2/.
4. **Node 22+.** Use the installer from https://nodejs.org, or `winget install OpenJS.NodeJS.LTS`.
5. **Docker Desktop with WSL2.** `wsl --install` (in an admin PowerShell, then reboot), then install Docker Desktop and keep "Use the WSL 2 based engine" on. `docker info` should work in PowerShell. Supabase's local stack runs in Docker.
6. **Supabase CLI.** Install Scoop (https://scoop.sh), then `scoop bucket add supabase https://github.com/supabase/scoop-bucket.git` and `scoop install supabase`.
7. **Ollama for Windows.** Install from https://ollama.com/download/windows. It runs in the system tray; check `curl http://localhost:11434/api/version` in PowerShell.
8. **Git line endings.** The repo's `.gitattributes` keeps LF everywhere, so Prettier passes. If you cloned before it existed, run `git rm --cached -r . && git reset --hard` once (this discards local changes).

Notes:
- On the first sign-in, Windows Defender Firewall may ask about the app listening on `127.0.0.1`. That's the Google sign-in redirect (loopback only, ports 53682–53685): **Allow** is safe, and it also works if you cancel.
- Tokens are stored in **Credential Manager** (Control Panel → Credential Manager → Windows Credentials), under `org.cubeconsulting.desktop-ai`. Long values like the Supabase session are split into several entries (`…#1`, `…#2`); that's expected ([DECISIONS](docs/DECISIONS.md)).
- The **Windows** workflow builds an unsigned installer for PRs that touch native code, scripts or dependencies (or run it by hand: Actions → Windows → Run workflow). Get it from the run's **Artifacts → windows-installer**. It's handy for testing on a Windows laptop without a dev setup.

### 2. Install and start the local database

```bash
npm install                 # also installs the pre-commit secret check
supabase start              # first run downloads Docker images (a few minutes)
```

`supabase start` applies every migration in `supabase/migrations/` and loads the fake data in `supabase/seed.sql`. It prints an `API URL` and an `anon key`.

### 3. Environment

```bash
cp .env.example .env.local
```

For local development, set:

```
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<anon key printed by supabase start>
VITE_ENABLE_DEV_LOGIN=true
```

Every variable is documented in [.env.example](.env.example). **Never put the service-role / secret key in any env file the app reads.**

### Environments: local, staging, production

The same code runs against three backends. Each is its own Supabase project (and, for staging and production, its own Google OAuth client), so testing never touches real data.

| Environment | Supabase | App config | Run | Build an installer |
|---|---|---|---|---|
| **local** | `supabase start` on your laptop, fake seed data | `.env.local` | `npm run tauri dev` | `npm run tauri build` |
| **staging** | a hosted project used for testing releases, sign-in and Drive. No real member data. | `.env.staging` | `npm run tauri:dev:staging` | `npm run tauri:build:staging` |
| **production** | CUBE's hosted project | `.env.prod` | (use CI) | `npm run tauri:build:prod` |

- `.env.staging` and `.env.prod` have the same keys as `.env.example`. They are git-ignored. Get the values from whoever owns that environment.
- Staging and production builds refuse to build if their file is missing a key or points at a local Supabase. They also never show the developer email sign-in, whatever `.env.local` says.
- Staging builds are a separate app, **CUBE Desktop AI Staging** (bundle id `org.cubeconsulting.desktop-ai.staging`), with their own keychain entries and cache. It installs next to the real app instead of replacing it.
- Settings shows an **Environment** row (Local / Staging) in every build except production.
- Releases pick their environment from the tag: `staging-v1.2.0` → staging, `v1.2.0` → production ([docs/RELEASING.md](docs/RELEASING.md)).

### 4. Run

```bash
npm run tauri dev
```

The first-run screen checks your RAM, checks Ollama, signs you in, then downloads the models (about 5–6 GB for `qwen3:8b` + `nomic-embed-text`). Use the **Dev email login** with a seeded user:

| Email | Role |
|---|---|
| `exec@cube.test` | Exec |
| `pm.acme@cube.test` / `sc.acme@cube.test` | PM / SC on Acme (current semester) |
| `c1.acme@cube.test` | Consultant on Acme |
| `pm.bright@cube.test` | PM on Brightside |
| `pm.past@cube.test` | PM on a **past** project only (so no elevated access) |

The password for every seeded user is `password123`.

> Tip: to avoid the 5 GB download while developing, point the local config at a model you already have:
> `update app_config set value='"llama3.2:3b"' where key in ('chat_model','chat_model_small');` in Studio (http://127.0.0.1:54323).

`npm run dev` (a browser at http://localhost:1420) also works for UI work, but Google sign-in, the keychain and the disk cache only work inside Tauri.

### 5. Tests

```bash
npm run typecheck
npm run lint
npm test            # Vitest: no network, Ollama and Drive are mocked
npm run test:db     # pgTAP RLS tests against the local database
npm run test:e2e    # Playwright: long content fits a 1280×800 window (first run: npx playwright install webkit chromium)
```

After changing a migration: `supabase db reset` (re-applies everything + seed), then `npm run db:types` to regenerate `src/lib/database.types.ts`, and commit both.

---

## Part B: one-time setup of a hosted environment (staging or production)

### 1. Supabase project

1. Create a project at https://supabase.com/dashboard (free tier is fine to start). Pick a region near Illinois (e.g. `us-east-2`).
2. Apply the migrations **in filename order**. The easiest way:
   ```bash
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push            # applies supabase/migrations/* in order
   ```
   Or paste each file from `supabase/migrations/` into the SQL editor, oldest first:
   1. `20261011000001_schema.sql`
   2. `20261011000002_access_helpers.sql`
   3. `20261011000003_rls.sql`
   4. `20261011000004_auth_allowlist.sql`
   5. `20261011000005_rag.sql`
   6. `20261011000006_defaults.sql`

   **Do not run `seed.sql` in production.** It's fake data.
3. **Turn on the sign-up allowlist hook:** Authentication → Hooks → *Before User Created* → Postgres function → `public.hook_before_user_created`.
4. **Storage:** create a bucket named `app-releases` and mark it **public**. This holds auto-update files (see [docs/RELEASING.md](docs/RELEASING.md)).
5. Copy **Project URL** and the **anon / publishable key** from Project Settings → API. Those go in the app build. The **service-role / secret key** goes **only** into the GitHub secret `STAGING_SUPABASE_SERVICE_ROLE_KEY` or `PRODUCTION_SUPABASE_SERVICE_ROLE_KEY` (used by the release workflow to upload update files). It must never appear in the repo or in the app.

### 2. Google Cloud (sign-in + Drive)

1. Go to https://console.cloud.google.com and create a project, e.g. "CUBE Desktop AI".
2. **APIs & Services → Library**: enable the **Google Drive API**.
3. **OAuth consent screen**:
   - User type / Audience: **External**, publishing status **Testing**. This is the v1.0 decision ([#19](https://github.com/uiuc-cube-consulting/desktop-ai/issues/19), [DECISIONS](docs/DECISIONS.md)).
   - Scopes: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`, `.../auth/drive.readonly`.
   - Testing mode allows **100 test users**, and refresh tokens expire **every 7 days**, so people reconnect Google weekly. The app handles this ("Reconnect Google").
   - `drive.readonly` is a Google **restricted** scope. Publishing to Production would need Google's verification and possibly a paid security assessment. That's out of scope for v1.0.

   **Adding and removing members (Testing mode).** Each member must be on **both** lists, using the same Google account:
   1. **Google:** Google Auth Platform → **Audience → Test users → Add users**. Paste their Google account email (one per line). It takes effect within a few minutes.
   2. **CUBE allowlist:** in the app's Admin console, or with the SQL below until it exists.

   If someone isn't a Google test user, Google shows "Access blocked: CUBE Desktop AI has not completed the Google verification process", and the app tells them to ask an exec.

   To offboard someone, remove them from the Google test users **and** deactivate them in the app.
4. **Credentials → Create credentials → OAuth client ID → Application type: Desktop app.**
   - No redirect URIs to configure: desktop clients accept any `http://127.0.0.1:<port>` loopback redirect. The app listens on ports 53682–53685.
   - Copy the **client ID** and **client secret** into `VITE_GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_SECRET` and into the GitHub secrets `<ENV>_GOOGLE_CLIENT_ID` / `<ENV>_GOOGLE_CLIENT_SECRET` (`<ENV>` is `STAGING` or `PRODUCTION`). Google documents that a desktop client's secret isn't confidential. PKCE protects the flow ([DECISIONS](docs/DECISIONS.md)).
5. **Supabase → Authentication → Sign In / Providers → Email: turn it off.** Google is the only way to sign in. Otherwise an email/password sign-up for an allowlisted address (even one with `grant_exec`) would work for someone who doesn't own that inbox, unless email confirmation is on. The dev email login is local-only.
6. **Supabase → Authentication → Providers → Google**: enable it. In **Client IDs** (also called "Authorized Client IDs"), add the desktop client ID. Paste the client secret too. The app signs in with `signInWithIdToken`, so Supabase never redirects. Leave "Skip nonce check" off: the app sends a nonce.

### 3. First exec and org data

Only the **first exec** needs SQL. Run this once in the Supabase SQL editor (lower-case email):

```sql
insert into allowed_emails (email, grant_exec) values ('first.exec@illinois.edu', true);
insert into semesters (name, starts_on, ends_on, is_current)
values ('Fall 2026', '2026-08-24', '2026-12-18', true);
```

Then sign in to the app as that person and do everything else in **Admin** (sidebar footer):
- **People:** paste members' emails so they can sign in. Make other execs here, too.
- **Projects & teams:** create each project, paste its Drive folder link, and add the PM, SCs and consultants **by email**. People who haven't signed in yet are added as "Joins on first sign-in", so they land straight in their project.
- **Semesters:** add the next semester and make it current when it starts.
- **App settings:** change models and other `app_config` values.

Remember that in Testing mode every member must also be a Google **test user** (§2).

The database enforces the rules (1 PM and at most 2 SCs per project, exec-only changes, at least one active exec), so the dashboard is only needed to recover from mistakes.

### 4. Releases and auto-update

See [docs/RELEASING.md](docs/RELEASING.md): generate the environment's updater signing key, add its `STAGING_*` or `PRODUCTION_*` GitHub secrets, push a tag.
