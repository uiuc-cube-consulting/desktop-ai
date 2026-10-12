# 03 · Drive search: integration

| File outside this folder | How it's used |
|---|---|
| `src/lib/auth/google.ts` | `driveTokens.getAccessToken()`, `GoogleAuthExpiredError` |
| `src/lib/native.ts` | `textCache` (Rust disk cache) |
| `src/lib/http.ts` | `appFetch()` (Tauri HTTP plugin, no CORS) |
| `src/lib/prompts/system.ts` | `QUERY_REWRITE_PROMPT` |
| `src-tauri/src/cache.rs` | disk cache commands |
| `src-tauri/capabilities/default.json` | allows `https://www.googleapis.com/*` |
| `src/features/02-rag/answer.ts` | calls `searchDrive` |
| `src/features/02-rag/buildPrompt.ts` | `truncate` |
| `src/features/06-setup-and-models/SettingsPage.tsx` | clear cache, reconnect |

**Config:** `drive_max_files`. **Data:** `projects.drive_folder_id` (set by execs).
**Google scope:** `https://www.googleapis.com/auth/drive.readonly`.
