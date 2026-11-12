# Decision log

Newest last. Each entry: what we decided, why, and what we considered instead. Add an entry whenever you make a choice someone might later ask "why is it like this?" about.

---

## 2026-10-11: Run the model locally with Ollama, not bundled

**Decision:** Each member installs Ollama separately. The app detects it at `localhost:11434`, links to the installer if it's missing, and pulls models with progress.
**Why:** Client NDAs rule out hosted AI. Ollama handles GPU/Metal/CPU differences, model storage and updates on macOS and Windows. Bundling a runtime would make the installer gigabytes larger and turn us into maintainers of a model runtime.
**Alternatives:** llama.cpp sidecar bundled with Tauri (bigger installer, more native code to maintain); MLX (macOS only).

## 2026-10-11: Model names come from `app_config`, chosen by RAM

**Decision:** `chat_model` (default `qwen3:8b`) for machines with ≥ 16 GB RAM, `chat_model_small` (`qwen3:4b`) below that, and `embed_model` (`nomic-embed-text`). All are read from Supabase on launch, and any missing model is pulled in the background.
**Why:** Execs can upgrade everyone's model by editing one row. 8B runs well on 16 GB Apple Silicon. 4B keeps 8 GB laptops usable.
**Detail:** Qwen3 "thinking" is turned off (`think: false`) for faster, direct answers, and any `<think>` block is stripped as a fallback.

## 2026-10-11: Google sign-in is done by the app, then handed to Supabase (`signInWithIdToken`)

**Decision:** The app runs Google OAuth itself with a **"Desktop app"** OAuth client: PKCE (S256), `state`, a hashed `nonce`, and a one-shot loopback listener on `127.0.0.1:53682–53685` (RFC 8252). It exchanges the code, then calls `supabase.auth.signInWithIdToken({ provider: 'google', token: id_token, nonce })`.
**Why:**
- Supabase doesn't refresh Google provider tokens, so we must refresh Drive tokens ourselves. Refreshing needs the OAuth client's credentials. With Supabase's hosted redirect flow, the refresh token is bound to a *Web* client whose secret really is confidential and can't ship in the app. With our own Desktop client, refreshing works from the app, as Google intends for installed apps.
- Loopback works the same on macOS and Windows without registering a custom URL scheme.
**About the "client secret":** Google documents that desktop clients can't keep a secret and doesn't treat it as one. PKCE protects the flow. It's still kept out of git (env/CI secret).
**Alternatives:** Supabase `signInWithOAuth` + deep link (can't refresh Drive tokens without a server holding the web client secret); a Supabase Edge Function that refreshes tokens (adds a server hop that sees Google refresh tokens).

## 2026-10-11: Tokens in the OS keychain

**Decision:** The Supabase session and the Google refresh token are stored with the `keyring` crate (macOS Keychain, Windows Credential Manager). The Google access token is only held in memory.
**Why:** localStorage in a webview is a plain file any local process can read.
**Windows size limit (2026-10-15, [#37](https://github.com/uiuc-cube-consulting/desktop-ai/issues/37)):** Credential Manager stores at most 2,560 bytes per entry, and `keyring` writes UTF-16, so values over 1,280 characters are rejected. A Supabase session is around 2,000–4,000 characters. `secrets.rs` therefore splits long values into 1,000-character chunks (`key#1`, `key#2`, …), with a header in `key`. Short values (like the Google refresh token) are stored exactly as before, so existing macOS installs need no migration. A missing chunk reads as "signed out" rather than as a corrupt session. *Alternatives:* encrypt the session into the app data dir with a keychain-held key (more code, and another file to protect); compress the session (still could exceed the limit for users with large metadata).

## 2026-10-11: Sign-up allowlist in two layers

**Decision:** The Auth hook `hook_before_user_created` rejects emails not in `allowed_emails`. Separately, the `handle_new_user` trigger only creates a profile for allowlisted emails, and every RLS helper requires a profile.
**Why:** If the hook is misconfigured (it's a dashboard setting), a stray Google account still sees nothing.

## 2026-10-11: Chat filing enforced by trigger and RLS

**Decision:** Non-exec chats must have a `project_id` the **owner** is a member of. RLS `WITH CHECK` enforces this for app writes, and the `chats_enforce_filing` trigger enforces it for every write, including dashboard and service-role writes.
**Why:** The spec requires it "not only in the UI". The trigger checks the owner, not the caller, so it also catches admin mistakes.

## 2026-10-11: Retrieval scope

**Decision:** Implemented once in `src/features/02-rag/retrievalScope.ts` (and `match_chunks` in SQL):
- a project chat retrieves from **that project only** (its chats + notes + Drive folder), even for PMs, SCs and execs who could read more;
- an exec cross-project chat retrieves from **all projects** (`project_ids = null`, still RLS-limited), with **no** Drive search.

**Why:** Answers stay focused and predictable, and nobody gets surprised by another client's material appearing in their answer. Browsing other projects is a UI action, not something retrieval does silently.
**Cross-project attribution (2026-10-16, [#39](https://github.com/uiuc-cube-consulting/desktop-ai/issues/39)):** in cross-project chats, each chat or note source is labelled for the model with its project (`Project note from project "…"`). The system prompt also says to name the project and never move one client's facts to another. Before this, the model credited Corner Cafe's pricing advice to Acme. Single-project chats are unchanged.
**Easy to change:** edit `retrievalScope()` and its tests. For example, let PMs/SCs include their other current projects. RLS still guarantees nobody retrieves what they can't read.

## 2026-10-11: `match_chunks` is SECURITY INVOKER

**Decision:** Vector search runs with the caller's permissions, so RLS on `chunks` applies.
**Why:** Passing another project's ID must return nothing for a consultant. This is tested in `supabase/tests/050_chunks_and_match_test.sql`.
**Trade-off:** HNSW scans then filter by RLS, so a heavily filtered search can return fewer than `match_count` rows. That's fine at CUBE's scale. Revisit (partial indexes, or `hnsw.iterative_scan`) if the corpus grows large.

## 2026-10-11: `chunks.project_id` is set by a trigger, never trusted from the client

**Why:** A client could otherwise insert a chunk for its own chat but label it with another project's ID, planting text in another project's retrieval. Tested.

## 2026-10-11: Drive is read live, never stored in Supabase

**Decision:** Search Drive at question time with the user's token, restricted to the project's folder tree (BFS, up to 60 folders). Export Google Docs/Slides as text and Sheets as CSV (first sheet). Cache the extracted text on disk, keyed by `fileId:modifiedTime`. PDF/DOCX/PPTX are extracted on the laptop too (since 2026-10-16, see below).
**Why:** Drive already enforces per-person access. Copying documents into a shared index would create a second copy with different, weaker access rules.
**Trade-off:** Drive `fullText contains` is keyword search, not meaning-based search. The local model rewrites the question into 2–3 keyword queries to compensate. An on-device semantic index is a team issue.
**Note:** citation cards store a ~240-character snippet of the Drive file with the message (see PRIVACY.md). Easy to drop if an engagement requires it.

## 2026-10-11: Small-model guardrails

**Decision:** Strip citation markers that don't match a real source, say clearly when no sources were found, label earlier chats as "past AI answer, may be wrong" and rank them below notes and Drive, and treat source text as data, not instructions (delimiter sanitizing).
**Why:** In end-to-end testing with a 4B model and no sources, it invented citations and facts. Indexed chats can also echo an earlier wrong answer back as a "source".
**Follow-up:** answer feedback (thumbs up/down) and a retrieval eval set are team issues.

## 2026-10-11: Notes are re-embedded on save, and backfilled when a lead opens Project info

**Why:** Notes added from the dashboard, the seed, or before an `embed_model` change have no embeddings for the current model. Leads/execs are the people allowed to write note chunks, so the backfill runs when they view the notes. It's de-duplicated per project.
**Chats too (2026-10-16, [#23](https://github.com/uiuc-cube-consulting/desktop-ai/issues/23)):** only a chat's owner may write its chunks, so each app re-embeds **its own user's** chats in the background after launch, once the models are present (`backfillChatIndex`). It handles chats with no chunks for the current model, at most 40 per launch, with a short pause between chats so Ollama stays responsive. All of a chat's new chunks go in one insert, and then its old-model chunks are deleted, so an interrupted run never leaves a half-indexed chat. A chat whose owner never opens the app again stays on the old model; an exec can't re-embed someone else's chat under RLS. That's acceptable at CUBE's scale.

## 2026-10-11: Auto-update via a public Supabase Storage bucket (repo is private)

**Decision:** `gh repo view --json visibility` returned **PRIVATE**. The Tauri updater can't fetch private GitHub release assets without a token, and we won't ship a GitHub token. `release.yml` therefore builds with `tauri-action`, then mirrors the signed bundles and a rewritten `latest.json` into the **public** `app-releases` bucket. The updater endpoint is `<SUPABASE_URL>/storage/v1/object/public/app-releases/latest.json`.
**Why:** Public read is fine: update bundles contain no secrets (the anon key is public by design), and they're signature-checked with our updater key.
**Alternatives:** make the repo public; a tiny proxy server with a GitHub token.

## 2026-10-11: Dev email login and seed users

**Decision:** When `VITE_ENABLE_DEV_LOGIN=true`, the sign-in screen shows an email/password form for the seeded `@cube.test` users.
**Why:** It lets every developer test every role locally without a Google client. It's never enabled in release builds (the release workflow doesn't set it). Email sign-up for real users is still blocked by the allowlist hook.

## 2026-10-11: Starter templates and default config ship as a migration, not seed

**Why:** Production needs them too. `seed.sql` is fake people and projects only.

## 2026-10-11: Toolchain versions

TypeScript is pinned to 6.0.x because `typescript-eslint` doesn't support TS 7 yet. Vite 8 (Rolldown/Oxc), Vitest 5, ESLint 10 flat config, Tailwind 4, React 19, Tauri 2.

## 2026-10-11: Desktop OAuth app in "Testing" vs published (decided 2026-10-15: Testing for v1.0)

`drive.readonly` is a Google *restricted* scope. Options: keep the consent screen in Testing (max 100 users, weekly re-auth); use an **Internal** app on a CUBE-administered Google Workspace (no cap, no verification); or go through Google verification. Tracked in [#19](https://github.com/uiuc-cube-consulting/desktop-ai/issues/19).

**Decision (2026-10-15):** v1.0 ships with the consent screen in **Testing**.
**Why:**
- It costs nothing and needs no review, so it doesn't put the October 29 launch at risk.
- CUBE is well under the 100-user cap.
- The app already handles the weekly expiry: Drive asks you to "Reconnect Google", and chat keeps working meanwhile.
- An Internal app would need Illinois IT to approve it in the university's Google tenant, and verification of a restricted scope can need a paid security assessment.

**Consequences:**
- Every member has to be added twice: as a Google **test user**, and on the in-app allowlist.
- Each member reconnects Google about once a week.
- Google shows an "unverified app" screen on first sign-in. INSTALL.md explains it.

**Revisit after launch** if CUBE gets its own Google Workspace (then make it Internal) or grows past about 80 members.

## 2026-10-11: Design tokens live in one file, and gold text gets its own darker token

**Decision:** Every color, radius and type size is a CSS variable in `src/styles/tokens.css`, mapped into Tailwind (`bg-subtle`, `text-muted`, `border-border`, `bg-gold`, …). The palette is CUBE's website palette, used exactly as given. One derived token was added: `--gold-text` (`#7d5b12`).
**Why:** The brand's `--gold-deep` (`#a87c1c`) is only 3.8:1 on white and 3.3:1 on cream, which fails WCAG AA for normal-size text. It stays for large text and icons. `--gold-text` is 6.2:1 on white and 5.4:1 on cream, for small gold-colored labels. `--gold` is never text on a light background (2.05:1). It's used only as a fill, with near-black text on it (9.2:1).
**Also derived:** tints (`--gold-tint`, `--brand-tint`), hover grounds, `--border-strong` for inputs, and muted red/green for error/success. These are tints of the palette or the two allowed exceptions; there are no new hues. In the dark theme, purple links switch to `--lavender` (6.8:1 on `#15110b`).

## 2026-10-11: Type scale is 12/13/14/16/20/24, and 13px is the default UI size

**Why:** It's a work tool, so it uses Linear-like density. Sidebars, menus and buttons use `text-ui` (13px). Chat answers and notes use 14px with 1.7 line height for long reading. Tailwind's `text-lg` is remapped to 16px so nobody accidentally adds an 18px step.

## 2026-10-11: shadcn/ui, restyled, with shadcn's semantic names kept as aliases

**Decision:** Components are shadcn/ui (Radix) copied into `src/components/ui/` and edited to CUBE tokens. shadcn's names (`primary`, `accent`, `popover`, `ring`, …) also exist as Tailwind colors pointing at CUBE tokens. That way a future `npx shadcn add <thing>` comes out themed instead of grey.
**Changes from stock shadcn:**
- Button variants are `primary` (gold), `secondary`, `ghost`, `destructive` and `link`. The **default is `secondary`**, so gold is always an explicit choice.
- Toasts use `sonner` (shadcn's replacement for its old Toast).
- `next-themes` was dropped: the theme follows the OS through CSS alone.
- `dark:` classes were stripped, because the tokens already switch for dark mode.

## 2026-10-11: Archivo is bundled, not loaded from Google Fonts

`@fontsource/archivo` (latin + latin-ext, weights 400–800) is bundled into the app.
**Why:** It's a privacy-first desktop app. It shouldn't contact Google on every launch, and it must render correctly offline. Tauri's CSP (`default-src 'self'`) would block Google Fonts anyway.

## 2026-10-11: App-level shared components in `src/components/`

The library has two layers:
- **Primitives** in `src/components/ui/`: shadcn/Radix plus `Spinner` and `Progress`.
- **App pieces** in `src/components/`: `StatusPill`, `RoleBadge`, `ProjectScopeHeader`, `SourceCard`, `CitationMarker`, `Markdown`, `EmptyState`, `ErrorState`/`Notice`, `ReadOnlyBanner`, `PageHeader`, `ConfirmDialog` and `Logo`.

These app pieces are **presentational**: props in, no Supabase or Ollama calls. That way they render in the UI gallery with fake data, and features wire them up.
Two additions were not in the original list: `ConfirmDialog` replaces `window.confirm()`, and `Notice` is a one-line form of `ErrorState`.
**Status pill:** a new `useOllamaHealth` hook keeps polling, every 20s while up and every 4s while down. That way the pill goes red if Ollama quits mid-session. `useOllamaStatus`, which stops once Ollama is found, is unchanged and still drives first-run setup.

## 2026-10-11: Error messages are classified for display, not changed

`describeError()` (`src/lib/format.ts`) maps raw messages to a title and a next step:
- Ollama down → "Open the Ollama app"
- network → "Check your connection"
- expired session → "Sign in again"
- anything else → shown as-is

It uses the live Ollama health check to disambiguate the browser's generic "Failed to fetch". The errors and how they're thrown are unchanged.

## 2026-10-11: UI pass, behavior notes

The redesign was meant to be visual only. These are the places where something visible changed beyond styling:
- **Citation card IDs are scoped per message** (`cite-<messageId>-<n>`). Before, every answer's first card was `cite-1`, so clicking `[1]` in a later answer scrolled to the *first* answer's card.
- **Template menu keyboard support:** with `/` typed, ↑/↓ choose and Enter/Tab pick. It uses `cmdk` with filtering turned off; `matchTemplates()` still decides what matches.
- **Confirmations use a dialog** instead of `window.confirm()`. The "not on a project" message is now a toast instead of `alert()`.
- **The chat list's load error is shown with a retry button.** Before, it was an unhandled promise rejection.
- **The first-run step order stays as it was:** system check → Ollama → sign in → model download. The design brief listed download before sign-in, but sign-in has to come first: model names come from `app_config`, which can only be read after sign-in (see "FirstRun pulled models before sign-in" in the foundation PR).
- **Gold rule on the project page:** "New chat in this project" is gold on the Chats tab. On Project info it turns secondary, so "Add note" is the only gold button there.
- **Grouped citations are rendered:** `[1, 4]` now shows as two markers, and `[2]:` mid-sentence is linked. Small models write citations this way often enough that the hero screen looked broken without it. This is display only: `stripInvalidCitations` (the saved text) is unchanged, and [#34](https://github.com/uiuc-cube-consulting/desktop-ai/issues/34) covers grouped numbers there.

## 2026-10-11: Design screenshots were taken with `gemma3:4b`

`docs/screenshots/` was captured against the local seed. During capture, the local `app_config` pointed at `gemma3:4b`, a model already on the dev machine; this avoided a 5 GB `qwen3:8b` download just for screenshots. In production the status pill and headers show whatever `app_config` says (default `qwen3:8b`). `supabase db reset` restored the default afterwards, and pgTAP passes on the clean seed.

## 2026-10-16: Admin console, and adding people to projects before they sign in

**Decision:** The admin console ([#1](https://github.com/uiuc-cube-consulting/desktop-ai/issues/1)) lets execs add someone to a project **by email**, even if they've never signed in.
- The email is allowlisted and stored in `pending_project_members`.
- On first sign-in, `handle_new_user` turns those rows into real memberships.

**Why:**
- On launch day, execs set up every team in advance.
- Without this, every member would sign in to an empty app and wait for an exec to assign them one by one, because `project_members` needs a profile and profiles only exist after sign-in.

**Guardrails (all tested in `080_admin_console_test.sql`):**
- Pending rows are exec-only.
- The PM/SC limits count pending people, so applying a pending row can't break them.
- A pending row that can no longer apply (for example, someone became PM via the dashboard meanwhile) is skipped with a warning, and **never blocks sign-in**.
- A pending row can't be created for someone who already signed in.

**Also:**
- `admin_add_project_member()` does allowlist + member-or-pending in one call.
- `set_current_semester()` switches semesters atomically.
- A trigger stops the app from demoting or deactivating the **last active exec**, so execs can't lock everyone out. The dashboard can still do it.
- The RPCs are SECURITY INVOKER, so RLS applies exactly as for direct writes.

**`session.refresh()` reloads in the background** (no full-screen spinner), so the page you're on stays open after an admin change.

**Alternatives:** wait for sign-in before assigning (bad launch-day experience); a SECURITY DEFINER admin API (more surface to get wrong than RLS + invoker functions).

## 2026-10-16: PDF, Word and PowerPoint are extracted in Rust, on the laptop

**Decision:** For PDF, DOCX and PPTX files found by Drive search ([#5](https://github.com/uiuc-cube-consulting/desktop-ai/issues/5)):
- The app downloads the file (`alt=media`) with the user's own token.
- It sends the raw bytes over Tauri IPC to `extract_document` (`src-tauri/src/extract.rs`), which runs on a blocking thread.
- **PDF** uses `pdf-extract`, wrapped in `catch_unwind`, because unusual PDFs can panic it.
- **DOCX/PPTX** are zip + XML: the text of `w:t` / `a:t` runs, a newline per paragraph, and slides sorted by number with "Slide N:" headings.
- The extracted text goes into the existing disk cache (`fileId:modifiedTime`) like Google Docs do.

**Why Rust rather than pdf.js:**
- Nothing is added to the web bundle.
- Big files never block the UI thread.
- The same code runs on macOS and Windows.

**Limits:**
- Files over **20 MB** (Drive's `size`) aren't downloaded.
- Decompressed XML is capped at 30 MB per entry, as a zip-bomb guard.
- Extracted text is capped at 400k characters.

**What people see:**
- A scanned PDF with no text layer shows a "No text found… it may be a scan" card.
- A file that fails to parse shows a card instead of failing the whole answer, and isn't cached, so a fixed file is retried.

**Not done:** OCR for scans; legacy `.doc`/`.ppt`; Excel files. They show as cards to open in Drive.

## 2026-10-16: Long Drive files send their most relevant passages; Sheets send every tab

**Decision ([#25](https://github.com/uiuc-cube-consulting/desktop-ai/issues/25)):**
- **Excerpts:** when a Drive file's text is longer than the per-file budget (4,000 characters), it's split into ~1,000-character passages and embedded with the local embedding model. The passages closest to the question are sent, in document order, with `[…]` between non-adjacent ones. Before, only the first 4,000 characters were sent.
- **Caching:** the passage vectors are cached on disk next to the extracted text, keyed by file, version, model and passage size. A second question about the same file only embeds the question.
- **Sheets:** Google Sheets are exported as `.xlsx` and read by the Rust extractor, so **every tab** is included, as "Sheet: name" sections. Drive's CSV export only returns the first tab. `.xlsx` files in Drive are read the same way.

**Why `.xlsx` and not the Sheets API:** it needs no second Google API to enable, no new scope, and no new host in the app's network allowlist. It reuses the extractor from #5.

**Limits:**
- At most 300 passages per file are embedded (about 300k characters).
- At most 2,000 rows per tab.
- If embedding fails, the app falls back to the first 4,000 characters.

## 2026-10-14: Source cards name their project only in cross-project chats, and only for chats and notes

**Decision:** `ChatView` passes a `projectId → name` map (from `useSession().projects`) down to `SourceCards` only when the chat has no single project. `sourceProjectName()` returns a name for chat and note sources and nothing for Drive sources.
**Why:** In a single-project chat every card would carry the same project name, which is clutter. Chat and note sources carry a `projectId`; Drive sources don't, and cross-project chats don't search Drive anyway (see "Retrieval scope"). The names are already in the session, so there are no extra queries.
**Alternatives:** always showing the project name (noisy); adding `projectId` to Drive sources (not needed while Drive isn't searched in cross-project chats; revisit if that changes).

## 2026-10-28: Coming back to the app keeps your place; the last page reopens after a restart

**Decision:** `SessionProvider` only treats `SIGNED_IN` as a sign-in when the user changes (`authEventAction()` in `src/lib/session.tsx`). A repeat for the same user just updates the session, and `USER_UPDATED` for the same user reloads in the background. The full-screen "Loading your projects…" state now only appears on the first load or a change of user. The last page (chat, project + tab, settings, admin tab) is saved per user in `localStorage` (`src/lib/lastView.ts`) and reopened on start, falling back to Home if it's gone.
**Why:** auth-js re-emits `SIGNED_IN` every time the window becomes visible again (`GoTrueClient._recoverAndRefresh`). That triggered a foreground reload, which unmounted `Main` and dropped you on Home with your unsent text gone (#88). Only ids are stored, so nothing sensitive goes to `localStorage`.
**Also:** component tests now run in jsdom with Testing Library (`*.test.tsx`, opted in with `// @vitest-environment jsdom`). Everything else stays in the node environment.

## 2026-10-28: Long pastes become attachments; text boxes stop growing at 5 lines

**Decision:** A paste over 20 lines or 2,000 characters never goes into the message box. The composer catches it and shows a `PastedTextChip` ("Pasted text · 143 lines", × to remove, click to preview). Attachments are saved in a new `messages.attachments` jsonb column (capped at ~1 MB per paste in the app, 4 MB per message in the database) and shown as the same chip in history. The model sees them between the sources and the question as `Pasted text N (… lines): <pasted_text id="N">…</pasted_text>`. The composer grows to 5 lines and then scrolls; so does the shared `Textarea`, except the Project info notes editor, which has a fixed `h-80` scrolling area.
**Why:** Inserting ~390 KB into a `<textarea>` took ~20 s in the browser's own editing code (React's render was ~76 ms), so the only real fix is not inserting it. A separate column keeps `content` short, so chat search, titles, the chat index and history sent to the model aren't flooded.
**Context budget:** pasted text gets what's left of the 8k-token window after reserving the full source budget, history and the answer (`DEFAULT_BUDGET.maxAttachmentChars`, about 4.8k characters). It's cut at whole lines, and the user is told before sending ("the first N of M lines will be used") and again next to the answer. The model is told too.
**Not done:** pasted text isn't embedded for search, and earlier messages' attachments aren't re-sent as history (they'd crowd out sources). If follow-up questions about a paste turn out to be common, revisit both.

## 2026-10-28: Long text never escapes the window; the rules live in shared components

**Decision:** The limits live in the shared pieces, so new screens get them without doing anything:
- `DialogContent` is at most 80% of the window tall. The header and footer stay put and `DialogBody` scrolls. Any other child shrinks and scrolls too, and a `<form>` wrapping the parts is `display: contents`, so its footer stays fixed.
- `Textarea` grows to 5 lines and then scrolls, measured in JS (`useAutoGrow`) as well as `field-sizing`, because not every WebView we ship on has `field-sizing`. The notes editor opts out (`autoGrow={false}`) for its fixed `h-80` area.
- `MessageBubble`, quotes in `Markdown` and Project info notes collapse behind "Show more" (`CollapsibleText`). Code blocks scroll inside a 60vh cap, and wide tables scroll sideways. `PageHeader` descriptions clamp to 2 lines. `ErrorState` descriptions and toasts scroll inside a cap.
- `body` has `overflow-wrap: anywhere`, so long URLs, file names and emails wrap instead of widening a column. Text cut off with `truncate` or `line-clamp` gets its full text as a hover title automatically (`src/lib/truncationTitles.ts`).
- `#root` is `position: relative; overflow: hidden`. The window itself never scrolls; only the panes inside it do.

**Why:** At 1280×800 with a 2,000-line transcript, a long project description pushed the Project page's tabs and notes out of reach. A long URL in an answer or note widened the chat to ~2,400px and pushed the notes column off the left edge, and a 2,000-line message or quote rendered at full length. Radix Select's hidden `<select>` near the bottom of a long Admin page made the whole app scroll by a few pixels. Fixing each screen separately would miss the next one.
**Why `anywhere` and not `break-word`:** only `anywhere` lowers an element's min-content width, which is what lets flex and grid items shrink below the longest word instead of stretching their container.
**Checked by:** `e2e/long-content.spec.ts` (Playwright, WebKit for macOS and Chromium for Windows' WebView2). It loads the gallery's "Long content" section at 1280×800 and fails if anything widens the page, hides text with no way to reach it, or if a dialog, text area or toast doesn't fit and scroll. `npm run test:e2e`, and a CI job.

## 2026-11-11: Answer feedback (👍/👎), and the choices inside it

**Decision ([#13](https://github.com/uiuc-cube-consulting/desktop-ai/issues/13)):** a new table `message_feedback` (one row per person per assistant answer), with row-level security as the real access rule and the UI mirroring it.

| Choice | Why | What we considered |
|---|---|---|
| **Anyone who can read the chat can rate its answers** (owner, teammates, browsing PM/SC, execs), writing only their own row | Matches the spec and the rule "rating rights = who can see the chat". The app ships the public anon key, so the database has to be the enforcer; hiding buttons is only a convenience. | Owner-only rating (would silently drop teammates' signal) |
| **Only assistant messages can be rated** (not in the spec) | Rating your own question is meaningless; enforced in the insert policy, not just the UI. | UI-only check (bypassable) |
| **Removing a rating hard-deletes the row** | A soft delete would need a `deleted_at` filter in every policy and query (forgetting one resurrects a removed rating), complicates re-rating (the primary key allows one row, so it would have to be revived), and keeps removed free-text in a client-confidential app. Matches the `on delete cascade` behaviour. | Soft delete. If history is ever wanted, add a separate `message_feedback_history` table filled by a trigger. |
| **Comment on 👎 only; switching to 👍 clears it** | The spec says "optional comment on 👎". A 👍 row never carries a comment, so readers never see "good answer" next to "pricing is outdated". The column still allows a comment on either, so 👍 comments need no migration later. | A comment on both, kept across flips |
| **Comment limit of 2,000 characters** (not in the spec) | A table of free text needs an upper bound. Enforced by a check constraint, with `maxLength` and a counter in the UI. | No limit |
| **The delete policy does not re-check that you can still read the message** (deviates from "only on messages you can read") | You should always be able to take your own rating back, even after losing access to the chat. Delete only touches your own row. | Reusing the insert check on delete |
| **Full-row update, no column-level grants** | `supabase-js` upsert writes every column in its payload, so column grants would break it. The update policy's `with check` already pins `user_id`. | Column grants |
| **`user_id` defaults to `auth.uid()` and references `profiles`** | Matches how other tables identify the author, and cascades when a person is removed. | No default (client must send it) |
| **Execs can read everyone's ratings in the database, but the app only loads your own** | For a later exec view and the retrieval eval, execs need the data. But `listMyFeedback` filters by `user_id`, because without it an exec's buttons would light up from other people's ratings. | Hiding other people's ratings from execs in the database (blocks the eval) |
| **Thumbs on every answer: always visible on the latest, hover-only on older ones** | Started as "latest answer only" (an icon on every answer felt busy), but then a rating you'd given vanished when a new answer arrived. Hover-only on older answers keeps them reachable without the clutter. The hover row floats over the gap between answers and takes no height, so it never moves the page. It stays visible during a save (switching layout mid-save made the page jump). | Latest only (ratings disappear); every answer always visible (busy) |
| **Selected thumb is a filled grey thumb, not purple** (differs from the maintainer's note on #13, which asked for purple `text-brand`) | Purple was the only saturated colour in a quiet row and competed with the gold Send button. The fill, not colour, carries the state, plus `aria-pressed`. Easy to switch back: one class in `FeedbackButtons.tsx`. | `text-brand` as requested; `text-fg` |
| **Failures: optimistic update with rollback, two error kinds** | A save that fails snaps back to the last saved state with an inline message and Try again. `denied` (Postgres 42501, e.g. access removed) locks the thumbs with no retry; `failed` covers everything else. Clicks are ignored while a save runs, which makes out-of-order responses impossible. | A request queue; per-error-code messages (more code, little extra value) |

**Not done on purpose:** ratings aren't used for retrieval yet, and comments aren't embedded (see [PRIVACY.md](PRIVACY.md)). `DATA_MODEL.md` and `ACCESS_MODEL.md` were not updated in this change.

**Known limitation:** each older answer loads its own rating, so opening a chat with N answers makes N small requests. `listMyFeedback` already accepts a list of ids, so a single request per chat is an easy follow-up if long chats feel slow.

**Testing note:** the pgTAP tests (`supabase/tests/`) run against the live local database and assume the seed data, so count-based checks fail after the app has been used. Run `supabase db reset` before `npm run test:db`.
