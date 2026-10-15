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
```

After changing a migration: `supabase db reset` (re-applies everything + seed), then `npm run db:types` to regenerate `src/lib/database.types.ts`, and commit both.

---

## Part B: one-time org setup (production)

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
5. Copy **Project URL** and the **anon / publishable key** from Project Settings → API. Those go in the app build. The **service-role / secret key** goes **only** into the GitHub secret `SUPABASE_SERVICE_ROLE_KEY` (used by the release workflow to upload update files). It must never appear in the repo or in the app.

### 2. Google Cloud (sign-in + Drive)

1. Go to https://console.cloud.google.com and create a project, e.g. "CUBE Desktop AI".
2. **APIs & Services → Library**: enable the **Google Drive API**.
3. **OAuth consent screen**:
   - User type: **Internal** if every member signs in with the same Google Workspace domain that you administer. Otherwise **External**.
   - Scopes: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`, `.../auth/drive.readonly`.
   - If External and in **Testing**: add every member as a test user. **There's a 100 test-user cap, and refresh tokens expire every 7 days**, so people will be asked to reconnect Google weekly. The app handles this ("Reconnect Google").
   - `drive.readonly` is a Google **restricted** scope. Publishing an External app to Production requires Google's verification, and may require a paid security assessment. This is an open decision: [#19](https://github.com/uiuc-cube-consulting/desktop-ai/issues/19).
4. **Credentials → Create credentials → OAuth client ID → Application type: Desktop app.**
   - No redirect URIs to configure: desktop clients accept any `http://127.0.0.1:<port>` loopback redirect. The app listens on ports 53682–53685.
   - Copy the **client ID** and **client secret** into `VITE_GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_SECRET` and into the GitHub secrets `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`. Google documents that a desktop client's secret isn't confidential. PKCE protects the flow ([DECISIONS](docs/DECISIONS.md)).
5. **Supabase → Authentication → Providers → Google**: enable it. In **Client IDs** (also called "Authorized Client IDs"), add the desktop client ID. Paste the client secret too. The app signs in with `signInWithIdToken`, so Supabase never redirects. Leave "Skip nonce check" off: the app sends a nonce.

### 3. First exec and org data

Until the admin console exists ([#1](https://github.com/uiuc-cube-consulting/desktop-ai/issues/1)), run these in the Supabase SQL editor:

```sql
-- 1. Let the first exec sign up (grant_exec makes them an exec automatically)
insert into allowed_emails (email, grant_exec) values ('first.exec@illinois.edu', true);

-- 2. Allow members (lower-case emails)
insert into allowed_emails (email) values ('netid1@illinois.edu'), ('netid2@illinois.edu');

-- 3. Semester (only one can be current)
insert into semesters (name, starts_on, ends_on, is_current)
values ('Fall 2026', '2026-08-24', '2026-12-18', true);

-- 4. Project, with its Drive folder (the ID at the end of the folder URL:
--    https://drive.google.com/drive/folders/<THIS PART>)
insert into projects (semester_id, name, client_name, drive_folder_id)
select id, 'Acme Retail', 'Acme', '1AbCdEf...' from semesters where is_current;

-- 5. Members, after they've signed in once (so a profile exists)
insert into project_members (project_id, user_id, role)
select p.id, pr.id, 'pm' from projects p, profiles pr
where p.name = 'Acme Retail' and pr.email = 'netid1@illinois.edu';
```

Each project allows 1 PM and at most 2 SCs. The database rejects anything more.

### 4. Releases and auto-update

See [docs/RELEASING.md](docs/RELEASING.md): generate the updater signing key, add GitHub secrets, push a `v*` tag.
