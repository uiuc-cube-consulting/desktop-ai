# Features

Every feature lives in its own folder. Built features have `README.md`, `SPEC.md` and `INTEGRATION.md` alongside the code. Team features have only a `SPEC.md` until someone picks them up. Each one is linked from its GitHub issue.

How to pick one up: [CONTRIBUTING.md](../../CONTRIBUTING.md).

| # | Folder | What it does | Owner | Status |
|---|---|---|---|---|
| 01 | [`01-chat`](01-chat/) | Project-scoped chat: sidebar, streaming, stop/regenerate, rename/delete | Foundation | Built |
| 02 | [`02-rag`](02-rag/) | Retrieval over project chats + notes, citations, background indexing | Foundation | Built |
| 03 | [`03-drive-search`](03-drive-search/) | Live Google Drive search in the project folder, with your own permissions | Foundation | Built |
| 04 | [`04-project-notes`](04-project-notes/) | "Project info" tab: notes by category, edit for PM/SC/exec | Foundation | Built |
| 05 | [`05-prompt-templates`](05-prompt-templates/) | `/` templates with a placeholder form; 5 starter templates | Foundation | Built |
| 06 | [`06-setup-and-models`](06-setup-and-models/) | First run, Ollama + model pulls, remote config, settings, auto-update | Foundation | Built |
| 11 | [`11-admin-console`](11-admin-console/) | Exec-only Admin: who can sign in, people (exec/active), semesters, projects + Drive folder links, teams and roles (including people who haven't signed in yet), and `app_config` | @recalculator | Built ([#1](https://github.com/uiuc-cube-consulting/desktop-ai/issues/1)) |
| 12 | [`12-teams-sharepoint-connector`](12-teams-sharepoint-connector/SPEC.md) | Live search of a project's Microsoft Teams channel files (SharePoint) via Microsoft Graph, alongside Google Drive, using the signed-in user's own Microsoft token | Unassigned | Issue [#2](https://github.com/uiuc-cube-consulting/desktop-ai/issues/2) · needs decision |
| 13 | [`13-semester-rollover`](13-semester-rollover/SPEC.md) | Close a semester, archive its projects, start the next one, optionally carry members over, and give everyone a clean archive view for browsing past semesters | Unassigned | Partly built (#49) · rest in [#3](https://github.com/uiuc-cube-consulting/desktop-ai/issues/3) |
| 14 | [`14-exec-dashboard`](14-exec-dashboard/SPEC.md) | An exec-only dashboard: search across all projects' chats and notes (keyword + semantic), plus an activity overview per project (chats this week, last activity, notes count) | Unassigned | Issue [#4](https://github.com/uiuc-cube-consulting/desktop-ai/issues/4) |
| 15 | [`15-drive-file-extraction`](15-drive-file-extraction/) | Read text from PDF, Word (.docx) and PowerPoint (.pptx) files found by Drive search, on the laptop (Rust) | @recalculator | Built ([#5](https://github.com/uiuc-cube-consulting/desktop-ai/issues/5)) |
| 16 | [`16-on-device-doc-index`](16-on-device-doc-index/SPEC.md) | Optional, per-user local embedding index of a user's most-used Drive folders, stored **only on the laptop**, so Drive search can find documents by meaning rather than exact keywords | Unassigned | Issue [#6](https://github.com/uiuc-cube-consulting/desktop-ai/issues/6) |
| 17 | [`17-prompt-library-editor`](17-prompt-library-editor/SPEC.md) | Create, edit, preview and share prompt templates in the app (global for execs, per-project for PMs/SCs), and add more consulting templates | Unassigned | Issue [#7](https://github.com/uiuc-cube-consulting/desktop-ai/issues/7) |
| 18 | [`18-project-notes-upgrade`](18-project-notes-upgrade/SPEC.md) | Rich markdown editor with live preview, pinning important notes to the top, and note history (who changed what, and restore) | Unassigned | Issue [#8](https://github.com/uiuc-cube-consulting/desktop-ai/issues/8) |
| 19 | [`19-export-to-google-doc`](19-export-to-google-doc/SPEC.md) | One click to export an assistant answer (or a whole chat) to a new Google Doc in the project's Drive folder, preserving headings, lists, tables and source links | Unassigned | Issue [#9](https://github.com/uiuc-cube-consulting/desktop-ai/issues/9) |
| 20 | [`20-chat-search-filters`](20-chat-search-filters/SPEC.md) | A search box at the top of the sidebar to filter chats by title (and optionally message text), with filters for "Mine only" and semester | @recalculator | Built ([#10](https://github.com/uiuc-cube-consulting/desktop-ai/issues/10), #85) |
| 21 | [`21-private-draft-chats`](21-private-draft-chats/SPEC.md) | Decide whether to allow a "not shared with project" mode for chats, and if yes, build it | Unassigned | Issue [#11](https://github.com/uiuc-cube-consulting/desktop-ai/issues/11) · needs decision |
| 22 | [`22-audit-log`](22-audit-log/SPEC.md) | Record who viewed which project's chats (and other sensitive reads/writes), visible to execs | Unassigned | Issue [#12](https://github.com/uiuc-cube-consulting/desktop-ai/issues/12) |
| 23 | [`23-answer-feedback`](23-answer-feedback/) | Thumbs up / thumbs down (with optional comment on a 👎) on assistant answers, stored per person for retrieval evaluation | @ashah-aanya | Built ([#13](https://github.com/uiuc-cube-consulting/desktop-ai/issues/13)) |
| 24 | [`24-retrieval-eval`](24-retrieval-eval/SPEC.md) | A fixed set of questions with expected sources over the seed data, and a script that reports retrieval hit rate, run in CI | Unassigned | Issue [#14](https://github.com/uiuc-cube-consulting/desktop-ai/issues/14) |
| 25 | [`25-code-signing`](25-code-signing/SPEC.md) | Sign and notarize macOS builds and sign Windows installers in the release workflow, so installs don't trigger "unidentified developer" / SmartScreen warnings | Maintainer | Partly built (#58) · not a feature issue: see [MAINTAINER_TODO](../../docs/MAINTAINER_TODO.md) · needs decision |
| 26 | [`26-model-picker`](26-model-picker/) | Pick any exec-approved chat model in Settings (Automatic stays RAM-based), with a download prompt and recent speed | @AadiDang | Built ([#16](https://github.com/uiuc-cube-consulting/desktop-ai/issues/16)) |
| 27 | [`27-ui-polish`](27-ui-polish/SPEC.md) | Dark mode (follow the OS), keyboard shortcuts, and better empty and loading states | Unassigned | Not planned for now (closed [#17](https://github.com/uiuc-cube-consulting/desktop-ai/issues/17)); dark mode follows the OS already |
| 28 | [`28-onboarding-guide`](28-onboarding-guide/) | A short first-run walkthrough (after setup) explaining what's private, what's shared, and how to get good answers | @recalculator | Built ([#18](https://github.com/uiuc-cube-consulting/desktop-ai/issues/18)) |
| 29 | [`29-copy-answer`](29-copy-answer/SPEC.md) | A Copy button on every answer: clean text, citation markers removed, sources listed | @tvisham | In progress ([#28](https://github.com/uiuc-cube-consulting/desktop-ai/issues/28)) |
| 30 | [`30-slide-generator`](30-slide-generator/SPEC.md) | Describe a deck (or pick a chat) and get a grounded .pptx in the official CUBE design, built on the laptop | Unassigned | Issue [#103](https://github.com/uiuc-cube-consulting/desktop-ai/issues/103), split into [#104](https://github.com/uiuc-cube-consulting/desktop-ai/issues/104) (outline JSON), [#105](https://github.com/uiuc-cube-consulting/desktop-ai/issues/105) (template filling), [#106](https://github.com/uiuc-cube-consulting/desktop-ai/issues/106) (preview/edit UI), [#107](https://github.com/uiuc-cube-consulting/desktop-ai/issues/107) (grounding). Needs the CUBE template file |
| 31 | [`31-chat-attachments`](31-chat-attachments/SPEC.md) | Drag PDF/DOCX/PPTX/XLSX/TXT/MD files into a chat; read on the laptop, only the file's name/type/size saved | Unassigned | Issue [#108](https://github.com/uiuc-cube-consulting/desktop-ai/issues/108) |

Not-yet-committed ideas live in issues labelled [`idea`](https://github.com/uiuc-cube-consulting/desktop-ai/issues?q=is%3Aopen+label%3Aidea), and get a folder here once accepted.

## Status values

| Status | Meaning |
|---|---|
| Built | Merged and tested |
| Issue #N | Spec written, open for someone to pick up |
| In progress (@name) | Someone is on it: update this when you take an issue |
| needs decision | Blocked on an exec decision recorded in the issue |

