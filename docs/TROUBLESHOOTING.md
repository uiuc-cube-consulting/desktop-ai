# Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| "Ollama isn't running" on first run | Ollama not installed, or not started | Install from https://ollama.com/download and open it (macOS: menu-bar llama icon; Windows: system tray). The screen re-checks every few seconds. |
| Error "Chat failed … Is Ollama running?" | Ollama quit, or the model was deleted | Start Ollama. Run `ollama list` to check the model from Settings is there; restart the app to re-download it. |
| Model download stuck or failed | Network / disk space | Retry in the app, or run `ollama pull qwen3:8b` in a terminal to see the real error. You need ~6 GB free. |
| Answers are very slow (< 5 tokens/s) | Big model on a small machine, or other heavy apps open | Close Chrome tabs/Zoom. Execs can lower `small_model_max_ram_gb` or the model size in `app_config`. Tokens/s shows under each answer. |
| Answer says "No project notes, chats or Drive files matched…" | Nothing relevant indexed yet | Ask a PM/SC to add Project info notes. Check the project has a Drive folder linked (Project info tab). |
| "Your Google Drive connection expired. Reconnect Google…" | Refresh token revoked or expired. In Google "Testing" mode this happens **every 7 days**. | Click **Reconnect Google** (in the chat or Settings). |
| "Drive permission is missing" | You unticked Drive access on Google's consent screen | Settings → Reconnect Google, and allow Drive access. |
| Drive card says "Can't read this file type" | Only Google Docs/Sheets/Slides, PDF, Word (.docx), PowerPoint (.pptx), Excel (.xlsx) and plain text are read | Open it from the card. Old `.doc`/`.ppt`/`.xls` files aren't read; save them as Google files or the newer formats. |
| Drive card says "No text found… it may be a scan" | The PDF is an image with no text layer | Open it from the card. OCR isn't supported. |
| Drive card says "Too large to read here" | The file is over 20 MB | Open it from the card, or split it. |
| Drive results never show up | Project has no `drive_folder_id`, or you don't have access to that folder in Drive | Ask an exec to link the folder. Check you can open it in your browser with the same Google account. |
| "This account is not on the CUBE allowlist" | Your email isn't in `allowed_emails` | Ask an exec to add it (lower-case), then sign in again. |
| "Your account doesn't have access yet" after signing in | Allowlisted after you first signed up, or deactivated | Exec: check `profiles` has a row with `active = true`. If no row, delete the user under Authentication → Users and have them sign in again. |
| Sidebar is empty / "not on a project yet" | No `project_members` row for you this semester | Ask an exec to add you to your project. |
| "Please update CUBE Desktop AI" | Execs raised `min_app_version` | Settings → Check for updates → Install. |
| macOS: "app can't be opened" | Unsigned build | Right-click → Open → Open. |
| Windows: SmartScreen warning | Unsigned build | More info → Run anyway. |
| "No free loopback port for sign-in" | Ports 53682–53685 in use (another copy of the app?) | Quit other copies and retry. |

## Developer issues

| Symptom | Fix |
|---|---|
| `supabase start` fails pulling images (429) | Retry. Docker registry rate limits are temporary. |
| RLS tests fail after editing a migration | `supabase db reset` then `npm run test:db`. Tests depend on `seed.sql` IDs. |
| CI fails "Generated types are up to date" | `npm run db:types` and commit `src/lib/database.types.ts`. |
| Pre-commit blocked: "Possible secrets found" | Remove the key (and rotate it if it was real). False positive? Adjust `scripts/check-secrets.mjs` in the same PR and explain why. |
| Google sign-in does nothing in `npm run dev` | Google sign-in needs the Tauri shell: `npm run tauri dev`. Use dev email login in the browser. |
