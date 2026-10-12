# Screenshots

Captured from the design-system PR. Each was taken against the local Supabase seed (fake people and projects) with real Ollama (`gemma3:4b` on the dev machine) at 1280×800 unless noted. `before/` holds the same screens before the redesign.

| File | Screen | Viewer |
|---|---|---|
| `chat.png` | Project chat with an answer, inline citations and source cards (README hero) | PM |
| `chat-dark.png` | The same chat in dark mode (follows the OS) | PM |
| `chat-large-window.png` | The same chat at 1920×1080 | PM |
| `chat-consultant.png`, `chat-readonly-consultant.png` | Own chat; a teammate's chat (read-only banner) | Consultant |
| `chat-readonly-pm.png`, `browse-readonly-pm.png` | Browsing another project's chat / project page | PM |
| `chat-cross-project-exec.png`, `new-chat-picker-exec.png`, `home-exec.png` | Cross-project chat, project picker, home | Exec |
| `chat-empty.png`, `templates.png`, `template-form.png` | New chat, `/` template menu, placeholder form | PM |
| `project-info-consultant.png`, `project-info-pm.png`, `project-info-pm-editing.png`, `project-chats-consultant.png` | Project page and notes, read-only vs editable | Consultant / PM |
| `home-consultant.png`, `settings.png`, `user-menu.png`, `sidebar-collapsed.png` | Home, settings, account menu, collapsed sidebar | Consultant / PM |
| `setup.png`, `setup-done.png` | First-run setup | Signed out |
| `state-searching.png`, `state-streaming.png` | Loading: searching, streaming | Consultant |
| `state-ollama-down.png`, `state-ollama-fix-settings.png` | Ollama unreachable (pill red, error with next step, Settings fix) | Consultant |
| `state-database-unreachable.png`, `state-offline.png`, `state-offline-dark.png` | Supabase unreachable; offline | Consultant |
| `ui-gallery.png` | Dev-only UI gallery (`/dev/ui`) | — |

The Ollama-down and database-unreachable states were produced by blocking those requests in the browser (a test-only fetch wrapper injected by the screenshot tool), not by changing the app.
