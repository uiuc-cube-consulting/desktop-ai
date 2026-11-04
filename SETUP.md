# Setup: environments and hosted projects

**Setting up a laptop for development? Follow the [README](README.md#local-setup).** It covers macOS and Windows, from installing the tools to signing in with the local test accounts.

This page is for the people who run CUBE's hosted environments: how local, staging and production differ, and the one-time setup of a staging or production Supabase + Google project (usually done once for the org by the account owner).

## Environments: local, staging, production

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

---

## One-time setup of a hosted environment (staging or production)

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
