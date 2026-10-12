# 06 · Setup and models: integration

| File outside this folder | How it's used |
|---|---|
| `src/App.tsx` | `Shell` shows `FirstRun` until setup + sign-in. `Main` uses `useBackgroundModelSync` and `checkForUpdate`. Version gate. |
| `src/lib/config.ts` | config parsing, `requiredModels`, `pickChatModel`, `isAppVersionSupported` |
| `src/lib/ollama.ts` | `version`, `listModels`, `pull` |
| `src/lib/auth/google.ts`, `pkce.ts` | OAuth flow, `driveTokens` |
| `src/lib/native.ts` | `systemInfo`, `oauthLoopback`, `secrets`, `textCache` |
| `src/lib/session.tsx` | session, config, sign out |
| `src-tauri/src/oauth.rs`, `secrets.rs`, `system.rs` | native commands |
| `src-tauri/tauri.conf.json` | `plugins.updater` (endpoint + pubkey placeholders, overridden at release) |
| `src-tauri/capabilities/default.json` | updater, process (relaunch), opener, HTTP allow-list |
| `.github/workflows/release.yml`, `scripts/*release*` | builds and publishes updates |

**Env:** `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_SECRET`, `VITE_ENABLE_DEV_LOGIN`, `VITE_OLLAMA_URL`.
**Config keys:** `chat_model`, `chat_model_small`, `small_model_max_ram_gb`, `embed_model`, `min_app_version`.
