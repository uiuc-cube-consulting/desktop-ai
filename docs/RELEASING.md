# Releasing

## Staging and production

Releases go to one of two environments, chosen by the tag. Each has its own Supabase project, bucket, Google client and **updater signing key**. A staging key can never sign a production update, and vice versa.

| | Staging | Production |
|---|---|---|
| Tag | `staging-v0.9.0` | `v1.0.0` |
| GitHub secrets / variables | `STAGING_*` | `PRODUCTION_*` |
| Private key file (keep off GitHub except as a secret) | `~/.tauri/cube-desktop-ai-staging.key` | `~/.tauri/cube-desktop-ai-production.key` |
| App | **CUBE Desktop AI Staging** (`org.cubeconsulting.desktop-ai.staging`) | **CUBE Desktop AI** (`org.cubeconsulting.desktop-ai`) |
| GitHub release | always a pre-release | pre-release only for `v0.*` |

Use staging to rehearse a release (build, publish, install, auto-update) before tagging production.

## How auto-update works

1. You push a tag (`staging-vX.Y.Z` or `vX.Y.Z`).
2. `.github/workflows/release.yml` builds installers for **macOS Apple Silicon**, **macOS Intel** and **Windows** with `tauri-apps/tauri-action`, signs the **update bundles** with that environment's updater key, and attaches everything to a **draft** GitHub release, including `latest.json`.
3. The `publish` job copies the update bundles and a rewritten `latest.json` into **that environment's** public Supabase Storage bucket `app-releases`, then publishes the GitHub release.
4. Installed apps check `<SUPABASE_URL>/storage/v1/object/public/app-releases/latest.json` on launch and from Settings → "Check for updates". They verify the signature, install, and restart.
5. The same job publishes the **first-install files** under stable names that always point at the newest release. [INSTALL.md](INSTALL.md) links to these, because members can't download from a private repo's GitHub Releases:
   - `<SUPABASE_URL>/storage/v1/object/public/app-releases/download/CUBE-Desktop-AI-mac-apple-silicon.dmg`
   - `…/download/CUBE-Desktop-AI-mac-intel.dmg`
   - `…/download/CUBE-Desktop-AI-windows-setup.exe`

   If any of the three is missing from the release, the job fails before uploading anything.

The repo is private, which is why we don't point the updater at GitHub Releases ([DECISIONS](DECISIONS.md)).

## One-time setup (per environment)

Do this once for staging and once for production. Below, `<ENV>` is `STAGING` or `PRODUCTION` and `<env>` is `staging` or `production`.

### 1. Updater signing key

```bash
npx tauri signer generate -w ~/.tauri/cube-desktop-ai-<env>.key
```

This prints a **public key** and writes the **private key** (password-protected) to that file. Store the file and password in the org's password manager. If you lose them, installed apps can't accept updates signed with a new key, and everyone has to reinstall by hand. Never reuse one environment's key for the other.

### 2. GitHub secrets and variables

Repo → Settings → Secrets and variables → Actions (or `gh secret set` / `gh variable set`).

| Name | Kind | Value |
|---|---|---|
| `<ENV>_TAURI_SIGNING_PRIVATE_KEY` | secret | contents of `~/.tauri/cube-desktop-ai-<env>.key` |
| `<ENV>_TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | secret | the password you chose |
| `<ENV>_TAURI_UPDATER_PUBKEY` | **variable** | the public key printed above |
| `<ENV>_SUPABASE_URL` | secret | `https://<ref>.supabase.co` |
| `<ENV>_SUPABASE_ANON_KEY` | secret | anon / publishable key (baked into the app) |
| `<ENV>_SUPABASE_SERVICE_ROLE_KEY` | secret | **only** used by the publish job to upload to Storage. Never in the app. |
| `<ENV>_GOOGLE_CLIENT_ID` | secret | Desktop OAuth client ID |
| `<ENV>_GOOGLE_CLIENT_SECRET` | secret | Desktop OAuth client "secret" |

The workflow checks that all of these are set for the tag's environment before building, and never falls back to the other environment's values.

### 3. Supabase bucket

A **public** bucket named `app-releases` in that environment's Supabase project (SETUP.md, "One-time setup of a hosted environment").

## Cutting a release

1. Pick the version, e.g. `0.2.0`, and set it in **both** `package.json` and `src-tauri/tauri.conf.json` (the workflow fails if they don't match the tag). Also update `Cargo.toml`.
2. PR: "chore: release v0.2.0". Merge after review.
3. **Rehearse on staging first.** Tag `main` with the staging prefix:
   ```bash
   git checkout main && git pull
   git tag staging-v0.2.0 && git push origin staging-v0.2.0
   ```
   Watch Actions → Release, then check that an installed **CUBE Desktop AI Staging** updates itself.
4. **Production:**
   ```bash
   git tag v0.2.0 && git push origin v0.2.0
   ```
   When Actions → Release is green, the GitHub release is published and installed apps update on next launch.
5. **Forcing an update:** set `app_config.min_app_version` to `"0.2.0"`. Older apps then refuse to chat until they update.

## Changing the model for everyone

No release needed. In Supabase → Table editor → `app_config`:

| To… | Set |
|---|---|
| Upgrade the main chat model | `chat_model` → e.g. `"qwen3:14b"` |
| Change the small-RAM model | `chat_model_small` |
| Move the RAM cut-off | `small_model_max_ram_gb` |

Apps download the new model in the background on next launch, with a banner showing progress. Use exact Ollama tags from https://ollama.com/library.

**Embedding model:** only switch to another **768-dimension** model unless you also write a migration for `chunks.embedding`. After switching, retrieval only uses chunks made with the new model. Notes are re-embedded automatically when a PM/SC/exec opens each project's Project info. Chats are re-embedded by their owners' apps in the background after launch, up to 40 chats per launch ([#23](https://github.com/uiuc-cube-consulting/desktop-ai/issues/23)), so expect older chats to come back into answers over a few days.

## First-install warnings (unsigned builds)

macOS builds are **ad-hoc signed** (`bundle.macOS.signingIdentity: "-"` in `tauri.conf.json`). That's free and needs no Apple account. Without it, Apple Silicon Macs call a downloaded app **"damaged"** and the only fix is a Terminal command. With it, people get the normal "Open Anyway" path described in [INSTALL.md](INSTALL.md).

Until code signing is set up (issue "macOS notarization & Windows code signing"):
- **macOS:** System Settings → Privacy & Security → **Open Anyway**, the first time (macOS 15 removed the right-click → Open shortcut).
- **Windows:** SmartScreen → "More info" → "Run anyway".
