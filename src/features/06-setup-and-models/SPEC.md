# 06 · Setup and models: spec

## Problem
Members aren't engineers. Installing a local model runtime, choosing a model size and signing in has to be guided, and model upgrades shouldn't need anyone to touch their laptop.

## Scope (built)
- **System check:** Rust `system_info` → OS, arch, total RAM. Chat model = `chat_model_small` if RAM + 0.5 GB < `small_model_max_ram_gb` (16), else `chat_model`.
- **Ollama:** detects `GET /api/version` on `localhost:11434`, polls every 4 s while down, links to ollama.com/download.
- **Sign in first, then models:** models are pulled only after sign-in, so the remote `app_config` (not built-in defaults) decides what to download.
- **Pull:** `POST /api/pull` streaming, with a progress bar per model and retry on error.
- **Remote config:** `loadConfig()` → validated `AppConfig`. Falls back to the last cached copy, then defaults. Model tags are validated with a regex.
- **Background sync:** on every launch, missing models are pulled, with a banner.
- **min_app_version:** older apps get an "update required" screen with the updater.
- **Google sign-in:** see DECISIONS. Refresh token in the keychain. `DriveTokenManager` refreshes, de-duplicates concurrent refreshes, and on `invalid_grant` clears the token and asks to reconnect.
- **Updater:** `check()` → download with progress → `relaunch()`. A banner shows when an update exists.

## What's left
- Model picker and performance mode (team issue).
- In-app onboarding walkthrough (team issue).
- Show disk-space needs before pulling. Allow cancelling a pull.
- Returning users whose session expired see the full setup screen again (steps auto-complete). Could be a dedicated sign-in screen.
