# 06 · Setup, models, settings and updates

First-run setup (OS/RAM check → Ollama check with install link → sign in → model download with progress), background model sync on every launch from remote `app_config`, the Settings page (version, models, Ollama status, Drive connection, "Check for updates", sign out), and the auto-updater.

```
06-setup-and-models/
  FirstRun.tsx              the 4-step setup screen
  SignIn.tsx                Google sign-in (PKCE + loopback → Supabase), dev email login
  modelManager.ts           ensureModels / missingModels (+ test)
  useOllamaStatus.ts        polls Ollama while it's down
  useBackgroundModelSync.ts pulls newly configured models on launch
  SettingsPage.tsx          settings + update install
  updater.ts                tauri-plugin-updater wrapper
```

Shared pieces: `src/lib/config.ts` (parse/validate remote config, model-by-RAM), `src/lib/auth/google.ts` (OAuth + Drive token refresh), `src-tauri/src/{oauth,secrets,system}.rs`.

**Test:** `npx vitest run src/features/06-setup-and-models src/lib`.
