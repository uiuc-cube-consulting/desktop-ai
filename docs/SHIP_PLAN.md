# v1.0 ship plan

**Target: Thursday, October 29, 2026.** Written October 15, 2026. Live progress is tracked in the pinned issue **"v1.0 launch checklist"** ([#43](https://github.com/uiuc-cube-consulting/desktop-ai/issues/43)); this file is the plan behind it.

**v1.0 means:**
- A CUBE member on a Mac **or** Windows laptop downloads an installer and installs it by following a short guide.
- They sign in with Google and see only the projects their role allows.
- They chat with local Qwen inside their project and get answers that cite project notes, past project chats and the project's Drive files (including PDF, Word and PowerPoint).
- The app updates itself.
- Execs add members, create projects, assign roles and link Drive folders inside the app, without the Supabase dashboard.

**Out of scope for v1.0:**
- Teams/SharePoint ([#2](https://github.com/uiuc-cube-consulting/desktop-ai/issues/2))
- Google verification (we ship in **Testing** mode, [#19](https://github.com/uiuc-cube-consulting/desktop-ai/issues/19))
- code signing ([#15](https://github.com/uiuc-cube-consulting/desktop-ai/issues/15); the install guide covers the warnings)
- the on-device index ([#6](https://github.com/uiuc-cube-consulting/desktop-ai/issues/6))
- the audit log ([#12](https://github.com/uiuc-cube-consulting/desktop-ai/issues/12))
- anything else not on the path above

---

## 1. Current state (checked October 15 on `main` @ `969ba15`)

### Passes

| Check | Result |
|---|---|
| `npm ci`, `npm run typecheck`, `npm run lint` (incl. raw-color check) | ✅ |
| `npm test` | ✅ 99/99 |
| `supabase db reset` + `supabase test db` | ✅ 139/139 |
| `cargo check` | ✅ |
| `npm run tauri build` (macOS arm64) | ✅ `.app` 8.15 MB, `.dmg` 3.9 MB |
| CI on GitHub (Ubuntu: web, Rust, database) | ✅ |

### Smoke test

Run against local Supabase in the browser build with the dev email login, using `gemma3:4b` in place of `qwen3:8b`. Everything worked:

| Role | What was checked |
|---|---|
| **PM** (`pm.acme`) | Sign in, setup, Project info (edit), `/` template menu and form, chat answer citing two notes, Settings |
| **Consultant** (`c1.acme`) | Sees only Acme, no "Browse all projects". Chat answer cites a note and the PM's earlier chat. Project info is read-only, with the banner. |
| **Exec** | Browse all projects, opens a consultant's chat read-only, cross-project chat across three projects |

### Broken or missing for v1.0

1. **Windows sign-in will not persist (launch blocker, found by reading code).**
   - `keyring` v3 stores secrets in Windows Credential Manager as UTF-16. It rejects anything over 2,560 bytes, which is **1,280 characters** (`keyring-3.6.3/src/windows.rs`).
   - The Supabase session JSON is **1,919 characters** for a seeded email user, and larger for a Google user. So `secret_set` fails on Windows.
   - Not caught because nothing has run on Windows.
2. **Nothing has been built or tested on Windows.** CI is Ubuntu-only, and `release.yml` has never run.
3. **Google sign-in and Drive have never run against a real OAuth client** ([#20](https://github.com/uiuc-cube-consulting/desktop-ai/issues/20)). Only the dev email login has been exercised end to end.
4. **The release and auto-update pipeline has never run** ([#21](https://github.com/uiuc-cube-consulting/desktop-ai/issues/21)):
   - no secrets or variables are set;
   - `tauri.conf.json` still has `REPLACE_WITH_…` updater placeholders, filled in at release time by `scripts/write-release-config.mjs`.
5. **No admin UI** ([#1](https://github.com/uiuc-cube-consulting/desktop-ai/issues/1)). Adding members, projects, roles and Drive links means SQL in the dashboard (SETUP.md Part B §3).
6. **PDF, DOCX and PPTX are found but unreadable** ([#5](https://github.com/uiuc-cube-consulting/desktop-ai/issues/5)). They show a "not yet supported" card.
7. **Only the first 4,000 characters of a Drive file reach the model** (`buildPrompt.ts` `maxCharsPerSource`). Long PDFs and decks will be cited for their first page only ([#25](https://github.com/uiuc-cube-consulting/desktop-ai/issues/25)). Sheets read the first tab only.
8. **Cross-project answers misattribute sources.** In the exec smoke test, the model credited Corner Cafe's pricing recommendation to "Acme". The context the model gets doesn't say which project each source is from. PR [#36](https://github.com/uiuc-cube-consulting/desktop-ai/issues/36) fixes the *cards*, not the *prompt*. (New issue.)
9. **Production Supabase auth needs one extra hardening step.**
   - The Email provider is on by default, and an email/password sign-up is reachable with the public anon key.
   - The allowlist hook still applies. But with email confirmation off, someone could register an allowlisted address (including one with `grant_exec`) without owning the inbox.
   - Production must turn the Email provider off; Google is the only sign-in. Added to the checklist below and to SETUP.md.
10. **Branch protection isn't available.**
    - The org is on GitHub **Free**, and the API returns 403 "Upgrade to GitHub Pro or make this repository public" for both branch protection and rulesets.
    - CODEOWNERS still has a placeholder team.

### Only works locally (by design, but worth knowing)

- **Dev email login** (`VITE_ENABLE_DEV_LOGIN`) is local only. The release workflow never sets it.
- **The browser build** (`npm run dev`) keeps the session in memory, because the keychain is Tauri-only. A reload signs you out.
- **Seeded notes have no embeddings** until a PM, SC or exec opens Project info. The seed can't call Ollama. Real notes are embedded on save.

### Open `TODO`s in the code

| Where | What |
|---|---|
| `src/components/Logo.tsx` | Logo TODO → [#32](https://github.com/uiuc-cube-consulting/desktop-ai/issues/32) |
| `.github/CODEOWNERS` | Placeholder team |

No `FIXME`s or stubs. The only "not supported" path is PDF/DOCX/PPTX ([#5](https://github.com/uiuc-cube-consulting/desktop-ai/issues/5)).

---

## 2. Team activity

My GitHub login is `@recalculator`. An issue counts as claimed if:
- someone else is assigned to it, or
- someone else said they're taking it, or
- there's an open PR or a pushed branch for it.

A claim with no activity for 5+ days counts as possibly stale. None are stale yet.

| Issue | Title | Status | v1.0 critical? | Owner |
|---|---|---|---|---|
| [#1](https://github.com/uiuc-cube-consulting/desktop-ai/issues/1) | Admin console for execs | Unclaimed | **Yes** | @recalculator (with Claude) |
| [#2](https://github.com/uiuc-cube-consulting/desktop-ai/issues/2) | Teams/SharePoint connector | Unclaimed · needs decision | No (blocked on Microsoft admin) | — |
| [#3](https://github.com/uiuc-cube-consulting/desktop-ai/issues/3) | Semester rollover & archive | Unclaimed | No (the admin console can set the current semester) | — |
| [#4](https://github.com/uiuc-cube-consulting/desktop-ai/issues/4) | Exec dashboard & org-wide search | Unclaimed | No | — |
| [#5](https://github.com/uiuc-cube-consulting/desktop-ai/issues/5) | PDF / DOCX / PPTX extraction | Unclaimed | **Yes** | @recalculator |
| [#6](https://github.com/uiuc-cube-consulting/desktop-ai/issues/6) | On-device document index | Unclaimed | No | — |
| [#7](https://github.com/uiuc-cube-consulting/desktop-ai/issues/7) | Prompt/skill library editor | Unclaimed | No | — |
| [#8](https://github.com/uiuc-cube-consulting/desktop-ai/issues/8) | Project notes upgrade | Unclaimed | No | — |
| [#9](https://github.com/uiuc-cube-consulting/desktop-ai/issues/9) | Export chat to Google Doc | Unclaimed | No | — |
| [#10](https://github.com/uiuc-cube-consulting/desktop-ai/issues/10) | Chat search and filters | **Closed** by @dide1 on Oct 14, 25 min after claiming it, **with no PR and no code on `main`**. Probably closed by mistake; worth a friendly check. | No | @dide1 |
| [#11](https://github.com/uiuc-cube-consulting/desktop-ai/issues/11) | Private draft chats | Unclaimed · needs decision | No | — |
| [#12](https://github.com/uiuc-cube-consulting/desktop-ai/issues/12) | Audit log | Unclaimed | No | — |
| [#13](https://github.com/uiuc-cube-consulting/desktop-ai/issues/13) | Answer feedback | Unclaimed | No | — |
| [#14](https://github.com/uiuc-cube-consulting/desktop-ai/issues/14) | Retrieval eval set | Unclaimed | No | — |
| [#15](https://github.com/uiuc-cube-consulting/desktop-ai/issues/15) | Code signing | Unclaimed | No (ship unsigned + install guide) | — |
| [#16](https://github.com/uiuc-cube-consulting/desktop-ai/issues/16) | Model picker | Unclaimed | No | — |
| [#17](https://github.com/uiuc-cube-consulting/desktop-ai/issues/17) | Dark-mode toggle, shortcuts, motion | Unclaimed | No | — |
| [#18](https://github.com/uiuc-cube-consulting/desktop-ai/issues/18) | In-app onboarding guide | Unclaimed | **Yes** (polish; first to cut if late) | @recalculator |
| [#19](https://github.com/uiuc-cube-consulting/desktop-ai/issues/19) | OAuth publishing decision | Unclaimed | **Yes** (decided: Testing for v1.0) | @recalculator |
| [#20](https://github.com/uiuc-cube-consulting/desktop-ai/issues/20) | E2E Google sign-in + Drive with a real client | Unclaimed | **Yes** | @recalculator + you |
| [#21](https://github.com/uiuc-cube-consulting/desktop-ai/issues/21) | Release dry run | Unclaimed | **Yes** | @recalculator + you |
| [#22](https://github.com/uiuc-cube-consulting/desktop-ai/issues/22) | Smoke test on Windows and Intel Macs | Unclaimed | **Yes** (needs people with the hardware) | you + pilot testers |
| [#23](https://github.com/uiuc-cube-consulting/desktop-ai/issues/23) | Re-embed chats after an `embed_model` change | Unclaimed | **Yes** (the admin console makes `embed_model` editable) | @recalculator |
| [#24](https://github.com/uiuc-cube-consulting/desktop-ai/issues/24) | Sidebar pagination + live refresh | Unclaimed | No | — |
| [#25](https://github.com/uiuc-cube-consulting/desktop-ai/issues/25) | Drive: excerpt the relevant part; all Sheet tabs | Unclaimed | **Yes** (needed for long PDFs/decks to be useful) | @recalculator |
| [#26](https://github.com/uiuc-cube-consulting/desktop-ai/issues/26) | Simple sign-in for returning users | Unclaimed | No | — |
| [#27](https://github.com/uiuc-cube-consulting/desktop-ai/issues/27) | Model download size + cancel | Unclaimed | No | — |
| [#28](https://github.com/uiuc-cube-consulting/desktop-ai/issues/28) | "Copy answer" button | **Claimed by @tvisham** (comment, Oct 14). No branch or PR yet. | No | @tvisham |
| [#29](https://github.com/uiuc-cube-consulting/desktop-ai/issues/29) | README/SETUP screenshots + GIF | Unclaimed | No (INSTALL.md is a separate new issue) | — |
| [#30](https://github.com/uiuc-cube-consulting/desktop-ai/issues/30) | Project name on source cards | **PR open: [#36](https://github.com/uiuc-cube-consulting/desktop-ai/issues/36) by @ashah-aanya** (claimed Oct 14, pushed Oct 15) | No | @ashah-aanya |
| [#32](https://github.com/uiuc-cube-consulting/desktop-ai/issues/32) | Real CUBE logo | Unclaimed | **Yes** (polish; needs the logo file from CUBE) | @recalculator |
| [#33](https://github.com/uiuc-cube-consulting/desktop-ai/issues/33) | Chat doesn't follow a streaming answer | Unclaimed | **Yes** | @recalculator |
| [#34](https://github.com/uiuc-cube-consulting/desktop-ai/issues/34) | `stripInvalidCitations` ignores grouped citations | **Claimed by @andrewpm-personal** (comment, Oct 13). No branch or PR yet; 2 days quiet. | No | @andrewpm-personal |

**Possibly stale (no activity in 5+ days):** none yet.
- [#34](https://github.com/uiuc-cube-consulting/desktop-ai/issues/34) becomes stale on Oct 18 if nothing moves.
- [#28](https://github.com/uiuc-cube-consulting/desktop-ai/issues/28) becomes stale on Oct 19.

**PR [#36](https://github.com/uiuc-cube-consulting/desktop-ai/issues/36) review:**
- Recommendation: **merge**.
- It passes typecheck, lint, 104 tests and the build on its branch, and follows UI_GUIDELINES and CONTRIBUTING. It changes no access rules.
- I verified it as an exec: cross-project cards read "Project note · Corner Cafe Pricing", and project chats are unchanged.
- The suggested review comment is in the report to the maintainer, not here.

**Conflict watch:** [#33](https://github.com/uiuc-cube-consulting/desktop-ai/issues/33) (auto-scroll) and the cross-project prompt fix touch `MessageList.tsx` / `ChatView.tsx`, which PR [#36](https://github.com/uiuc-cube-consulting/desktop-ai/issues/36) also changes. If [#36](https://github.com/uiuc-cube-consulting/desktop-ai/issues/36) merges first, there's nothing to resolve. Otherwise keep those changes minimal and rebase.

---

## 3. Critical path to v1.0

### 3a. Things only you can do (accounts and consoles)

Do A and B first: they unblock [#20](https://github.com/uiuc-cube-consulting/desktop-ai/issues/20). C unblocks the release dry run ([#21](https://github.com/uiuc-cube-consulting/desktop-ai/issues/21)). Values in `code` are exact; anything in `<angle brackets>` is yours to fill.

#### A. Production Supabase project (about 20 min)

1. Go to https://supabase.com/dashboard → **New project**.
   - Organization: CUBE's (create one called `CUBE Consulting` if needed).
   - Name: `cube-desktop-ai`.
   - Database password: generate one and save it in your password manager.
   - Region: **East US (Ohio)** (`us-east-2`).
   - Plan: Free.
2. Wait for it to provision. Then on your Mac:
   ```bash
   cd ~/Projects/cube-desktop-ai/desktop-ai
   supabase login
   supabase link --project-ref <project-ref>     # the ref is in the dashboard URL: /project/<ref>
   supabase db push                               # applies supabase/migrations/* in order
   ```
   Don't run `seed.sql` in production.
3. **Authentication → Hooks → Add hook → Before User Created**:
   - Hook type: **Postgres**.
   - Schema: `public`.
   - Function: `hook_before_user_created`.
   - Save, and make sure it's **enabled**.
4. **Authentication → Sign In / Providers → Email:** turn **off** "Enable Email provider". Google is the only sign-in method (see §1, item 9).
5. **Storage → New bucket:**
   - Name: `app-releases`.
   - **Public bucket: on.**
   - Leave the file size limit empty, or set 200 MB.
6. **Project Settings → API Keys.** Copy three things into your password manager, not into chat or any file in the repo:
   - **Project URL:** `https://<project-ref>.supabase.co`
   - **anon / publishable** key
   - **service_role / secret** key: this is for GitHub secrets only, never the app
7. **SQL editor → New query.** Bootstrap yourself as the first exec. Lower-case the email.
   ```sql
   insert into allowed_emails (email, grant_exec) values ('<your-cube-google-email>', true);
   insert into semesters (name, starts_on, ends_on, is_current)
   values ('Fall 2026', '2026-08-24', '2026-12-18', true);
   ```
   Everything after this (members, projects, roles, Drive links) is done in the app once [#1](https://github.com/uiuc-cube-consulting/desktop-ai/issues/1) ships.

#### B. Google Cloud OAuth client (about 20 min)

1. Go to https://console.cloud.google.com → project picker → **New project**.
   - Name: `CUBE Desktop AI`.
   - Use the CUBE Google account that should own it long-term, not a personal one that leaves with you.
2. **APIs & Services → Library** → search "Google Drive API" → **Enable**.
3. **Google Auth Platform → Get started** (older consoles: "OAuth consent screen"):
   - App name: `CUBE Desktop AI`
   - User support email: `<your CUBE email>`
   - Audience: **External**
   - Contact email: `<your CUBE email>` → **Create**
4. **Data access → Add or remove scopes.** Add these four, then **Update → Save**:
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/userinfo.profile`
   - `.../auth/drive.readonly` (restricted scope)
5. **Audience:**
   - Publishing status: leave it at **Testing**. This is the v1.0 decision ([#19](https://github.com/uiuc-cube-consulting/desktop-ai/issues/19)).
   - **Test users → Add users:** add yourself and the pilot testers first, then every member before launch. The limit is 100 users.
   - Members must use the same Google account that's on the allowlist.
6. **Clients → Create client:**
   - Application type: **Desktop app**
   - Name: `CUBE Desktop AI (desktop)` → **Create**
   - Copy the **Client ID** (`…apps.googleusercontent.com`) and **Client secret** into your password manager. No redirect URIs are needed: desktop clients accept `http://127.0.0.1:<port>`, and the app uses ports 53682–53685.
7. Back in **Supabase → Authentication → Sign In / Providers → Google:**
   - Enable: **on**
   - Client IDs: paste the desktop **Client ID**
   - Client Secret (for OAuth): paste the **Client secret**
   - Skip nonce checks: **off**
   - Allow users without an email: **off**
   - **Save**
8. Tell me when A and B are done. For the [#20](https://github.com/uiuc-cube-consulting/desktop-ai/issues/20) end-to-end test, you'll put the production URL, anon key and Google client ID/secret into your local `.env.local` (I'll give you the exact lines). You never need to paste secrets into chat.

#### C. Updater signing key and GitHub secrets (about 10 min)

1. Generate the key:
   ```bash
   npx tauri signer generate -w ~/.tauri/cube-desktop-ai.key
   ```
   Choose a password and save it in your password manager. **Back up `~/.tauri/cube-desktop-ai.key`** in the password manager too. If it's lost, every installed app has to be reinstalled by hand.
2. Add the secrets and the variable. The `gh` commands read from files and prompts, so nothing lands in your shell history:
   ```bash
   cd ~/Projects/cube-desktop-ai/desktop-ai
   gh secret set TAURI_SIGNING_PRIVATE_KEY < ~/.tauri/cube-desktop-ai.key
   gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD      # paste when prompted
   gh variable set TAURI_UPDATER_PUBKEY --body "$(cat ~/.tauri/cube-desktop-ai.key.pub)"
   gh secret set SUPABASE_URL                            # https://<project-ref>.supabase.co
   gh secret set SUPABASE_ANON_KEY                       # anon / publishable key
   gh secret set SUPABASE_SERVICE_ROLE_KEY               # service_role key (CI publish job only)
   gh secret set GOOGLE_CLIENT_ID                        # desktop client ID
   gh secret set GOOGLE_CLIENT_SECRET                    # desktop client secret
   gh secret list && gh variable list                    # should show 7 secrets + 1 variable
   ```

#### D. Repo governance (about 5 min, plus a decision)

1. **CODEOWNERS:** tell me the GitHub handles of the tech leads (e.g. `@recalculator @<co-lead>`), and I'll replace `@uiuc-cube-consulting/REPLACE-ME-tech-leads` in a PR. Or edit `.github/CODEOWNERS` yourself.
2. **Branch protection can't be turned on today.** The org is on GitHub Free and the repo is private. Pick one:
   - **Free:** apply for GitHub's education benefits for the org (https://education.github.com) and check whether a free Team upgrade is offered for student organizations.
   - **Paid:** upgrade the org to GitHub Team (per-seat cost).
   - **For launch:** rely on CI plus the review norm in CONTRIBUTING. I merge my own PRs only when CI is green.

   When protection is available: Settings → Branches → Add rule for `main`:
   - Require a pull request (1 approval, Code Owners)
   - Require status checks: `Typecheck, lint, unit tests, build`, `Rust (cargo check + clippy)`, `Database (migrations + RLS tests)` and, once added, `Windows`
   - Block force pushes

#### E. People (ongoing)

1. **By Oct 23:** recruit 3 pilot testers who aren't engineers. At least one must be on **Windows**, and ideally one on an Intel Mac. Add them to the Google test users (B5) and send me their emails to allowlist via the admin console.
2. **Oct 26:** run the pilot install with them using `docs/INSTALL.md`. Watch, don't help. Note every place they got stuck.
3. **By Oct 27:** collect the member list. Add everyone as Google test users (≤ 100) and on the allowlist.
4. **Before launch:** follow up on the claims in §2 ([#10](https://github.com/uiuc-cube-consulting/desktop-ai/issues/10), and [#28](https://github.com/uiuc-cube-consulting/desktop-ai/issues/28)/#34 if they go quiet).

### 3b. Things I'll build, in order

Each item is one branch, one PR, CI green, squash-merged.

| # | Work | Issue | Needs from you |
|---|---|---|---|
| 1 | Windows keychain fix: store long secrets in chunks | [#37](https://github.com/uiuc-cube-consulting/desktop-ai/issues/37) | — |
| 2 | Windows CI job (typecheck, lint, test, `tauri build`) + SETUP.md Windows section | [#38](https://github.com/uiuc-cube-consulting/desktop-ai/issues/38) | — |
| 3 | Production readiness of Google sign-in + Drive; record the Testing-mode decision ([#19](https://github.com/uiuc-cube-consulting/desktop-ai/issues/19)); production Email-provider guidance | [#20](https://github.com/uiuc-cube-consulting/desktop-ai/issues/20), [#19](https://github.com/uiuc-cube-consulting/desktop-ai/issues/19) | A + B, then 30 min together for the real-flow test |
| 4 | Admin console: allowlist, people, semesters, projects, members/roles, Drive links, `app_config`; exec-only via RLS, with access tests | [#1](https://github.com/uiuc-cube-consulting/desktop-ai/issues/1) | — |
| 5 | PDF / DOCX / PPTX extraction on the laptop | [#5](https://github.com/uiuc-cube-consulting/desktop-ai/issues/5) | — |
| 6 | Drive: excerpt the most relevant part, read all Sheet tabs | [#25](https://github.com/uiuc-cube-consulting/desktop-ai/issues/25) | — |
| 7 | Cross-project answers say which project a source came from | [#39](https://github.com/uiuc-cube-consulting/desktop-ai/issues/39) | — |
| 8 | Auto-scroll while streaming | [#33](https://github.com/uiuc-cube-consulting/desktop-ai/issues/33) | — |
| 9 | Re-embed chats after an `embed_model` change | [#23](https://github.com/uiuc-cube-consulting/desktop-ai/issues/23) | — |
| 10 | `docs/INSTALL.md` for non-engineers, linked from README | [#40](https://github.com/uiuc-cube-consulting/desktop-ai/issues/40) | Screenshots from the pilot (placeholders until then) |
| 11 | Release dry run: `v0.9.0` → `v0.9.1` auto-update on macOS + Windows | [#21](https://github.com/uiuc-cube-consulting/desktop-ai/issues/21) | C, plus a Windows machine (or a pilot tester) to confirm the update |
| 12 | Onboarding guide | [#18](https://github.com/uiuc-cube-consulting/desktop-ai/issues/18) | — |
| 13 | Real logo | [#32](https://github.com/uiuc-cube-consulting/desktop-ai/issues/32) | The logo file (PNG/SVG, transparent background) |
| 14 | Pilot fixes, then `v1.0.0` | [#42](https://github.com/uiuc-cube-consulting/desktop-ai/issues/42) | E |

### 3c. Things teammates own that v1.0 depends on

**None of the claimed issues are on the critical path**, so a slip there doesn't move the launch date.
- **[#30](https://github.com/uiuc-cube-consulting/desktop-ai/issues/30) / PR [#36](https://github.com/uiuc-cube-consulting/desktop-ai/issues/36) (@ashah-aanya):** ready to merge. If it slips, [#7](https://github.com/uiuc-cube-consulting/desktop-ai/issues/7) and [#8](https://github.com/uiuc-cube-consulting/desktop-ai/issues/8) in the list above have a small merge conflict in `MessageList.tsx` / `ChatView.tsx` (low risk).
- **[#28](https://github.com/uiuc-cube-consulting/desktop-ai/issues/28) (@tvisham), [#34](https://github.com/uiuc-cube-consulting/desktop-ai/issues/34) (@andrewpm-personal):** nice to have. If they land before Oct 27 they ship in v1.0, otherwise in v1.0.x.
- **[#22](https://github.com/uiuc-cube-consulting/desktop-ai/issues/22) (Windows / Intel smoke test)** needs **people with the hardware**, not code. This is the biggest schedule risk: a Windows-only bug found on Oct 26 leaves little room. Mitigation: Windows CI from day 1, and a Windows tester on the v0.9.0 dry run (Oct 23–24), not just the pilot.

---

## 4. Gaps: needed for v1.0, no issue yet (created as part of this plan)

| Gap | Issue |
|---|---|
| Windows: session too large for Credential Manager, so sign-in won't persist | [#37](https://github.com/uiuc-cube-consulting/desktop-ai/issues/37) |
| CI: Windows job; SETUP.md Windows section | [#38](https://github.com/uiuc-cube-consulting/desktop-ai/issues/38) |
| Cross-project answers don't tell the model which project a source is from | [#39](https://github.com/uiuc-cube-consulting/desktop-ai/issues/39) |
| `docs/INSTALL.md` install guide for non-engineers | [#40](https://github.com/uiuc-cube-consulting/desktop-ai/issues/40) |
| Production setup: Supabase project, Google OAuth client, secrets (the §3a checklist) | [#41](https://github.com/uiuc-cube-consulting/desktop-ai/issues/41) |
| Pilot install with non-engineers (one on Windows), then fixes | [#42](https://github.com/uiuc-cube-consulting/desktop-ai/issues/42) |

---

## 5. Schedule (Oct 15 → Oct 29)

| Day | Me (with Claude) | You |
|---|---|---|
| **Thu Oct 15** | Diagnose, plan, GitHub housekeeping. Windows keychain fix. Windows CI. | Read this plan. Start **A** (Supabase) and **B** (Google). |
| **Fri Oct 16** | [#20](https://github.com/uiuc-cube-consulting/desktop-ai/issues/20) code side, [#19](https://github.com/uiuc-cube-consulting/desktop-ai/issues/19) decision recorded. **Real Google sign-in + Drive test together.** Start [#1](https://github.com/uiuc-cube-consulting/desktop-ai/issues/1) (admin console: database + access tests). | Finish A + B. 30 min for the real-flow test. Start **C** (secrets). |
| **Sat Oct 17** | [#1](https://github.com/uiuc-cube-consulting/desktop-ai/issues/1) admin console UI (allowlist, people, semesters). | — |
| **Sun Oct 18** | [#1](https://github.com/uiuc-cube-consulting/desktop-ai/issues/1) (projects, members/roles, Drive links, `app_config`). Merge. | Check [#34](https://github.com/uiuc-cube-consulting/desktop-ai/issues/34)'s claim if it's still quiet. |
| **Mon Oct 19** | [#5](https://github.com/uiuc-cube-consulting/desktop-ai/issues/5) PDF/DOCX/PPTX extraction. | Finish **C**. Recruit pilot testers (**E1**). |
| **Tue Oct 20** | [#25](https://github.com/uiuc-cube-consulting/desktop-ai/issues/25) Drive excerpts + Sheet tabs. Cross-project attribution fix. | — |
| **Wed Oct 21** | [#33](https://github.com/uiuc-cube-consulting/desktop-ai/issues/33) auto-scroll, [#23](https://github.com/uiuc-cube-consulting/desktop-ai/issues/23) re-embed. INSTALL.md draft. | Send me the pilot testers' emails. |
| **Thu Oct 22** | Version bump PR to `0.9.0`. Buffer for anything that slipped. | Get the logo file from CUBE ([#32](https://github.com/uiuc-cube-consulting/desktop-ai/issues/32)). |
| **Fri Oct 23** | **Release dry run part 1 ([#21](https://github.com/uiuc-cube-consulting/desktop-ai/issues/21)):** tag `v0.9.0`, macOS + Windows installers, `latest.json` in the bucket. | Install v0.9.0 on your Mac. Have a Windows tester install it. |
| **Sat Oct 24** | **Dry run part 2:** tag `v0.9.1`, confirm installed apps update. Fix `release.yml` if needed. | Confirm the update arrived on both machines. |
| **Sun Oct 25** | [#18](https://github.com/uiuc-cube-consulting/desktop-ai/issues/18) onboarding, [#32](https://github.com/uiuc-cube-consulting/desktop-ai/issues/32) logo. Pilot kit ready (`v0.9.x` + INSTALL.md). | Allowlist and test-user the pilot testers. |
| **Mon Oct 26** | Triage pilot findings. | **Pilot install** with 3 non-engineers (1 Windows). Real-device notes for [#22](https://github.com/uiuc-cube-consulting/desktop-ai/issues/22). |
| **Tue Oct 27** | Fix pilot bugs. **Code freeze at end of day.** | Add every member to the Google test users + allowlist. Create real projects and link Drive folders in the admin console. |
| **Wed Oct 28** | `1.0.0` version PR. Final smoke as consultant, PM and exec on **production**. Release notes. | Final go/no-go. |
| **Thu Oct 29** | **Tag `v1.0.0`.** Watch the release, verify `latest.json`, and help with the first installs. | Announce, with a link to INSTALL.md. |

**If we fall behind, cut in this order:**
1. [#32](https://github.com/uiuc-cube-consulting/desktop-ai/issues/32) (logo)
2. [#18](https://github.com/uiuc-cube-consulting/desktop-ai/issues/18) (onboarding)
3. [#23](https://github.com/uiuc-cube-consulting/desktop-ai/issues/23) (re-embed; just don't change `embed_model` before v1.1)
4. [#25](https://github.com/uiuc-cube-consulting/desktop-ai/issues/25) Sheet tabs (keep the excerpting)

The launch date holds as long as these are done by Oct 24: A–C, [#20](https://github.com/uiuc-cube-consulting/desktop-ai/issues/20), [#1](https://github.com/uiuc-cube-consulting/desktop-ai/issues/1), [#5](https://github.com/uiuc-cube-consulting/desktop-ai/issues/5) and the dry run.
