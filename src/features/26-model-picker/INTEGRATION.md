# 26 · Model picker: integration

| File | How it's used |
|---|---|
| `src/lib/config.ts` | `chatModelsAllowed` (`chat_models_allowed`, validated by `parseAllowedModels`); `allowedChatModels()` |
| `src/features/06-setup-and-models/useBackgroundModelSync.ts` | resolves the saved choice, falls back if it's no longer approved or was deleted from Ollama; exposes `picker` (choose, download, progress) |
| `src/features/06-setup-and-models/SettingsPage.tsx` | the dropdown, download confirm, progress row and Recent speed row |
| `src/features/01-chat/useChat.ts` | records each finished answer's tokens/sec under the model that wrote it |
| `src/App.tsx` | passes `sync.picker` to Settings |
| `src/features/11-admin-console/adminHelpers.ts`, `ConfigAdmin.tsx` | the "Extra chat models" field |
| `src-tauri/capabilities/default.json` | allows `https://registry.ollama.ai/*` for the size lookup |

**Database:** optional `app_config` key `chat_models_allowed` (jsonb array); no migration needed. **Access rules:** none changed; only execs can write `app_config`. **Privacy:** the registry request is listed in [PRIVACY.md](../../../docs/PRIVACY.md).
