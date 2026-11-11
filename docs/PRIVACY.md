# Privacy: what leaves the laptop

Use this page to check CUBE Desktop AI against a client NDA. It lists every network destination the app talks to and exactly what it sends there.

## Short version

- **No AI provider ever receives your prompts or client documents.** The model runs on your laptop in Ollama.
- **Client documents stay in Google Drive.** The app reads them on your laptop, with your own Google permissions, and never uploads them anywhere.
- **Chats and manual project notes are stored in CUBE's own Supabase database**, visible to the people the [access rules](ACCESS_MODEL.md) allow.

## Every destination

| Destination | What's sent | What's never sent |
|---|---|---|
| **Ollama on `localhost:11434`** (your laptop) | Prompts, retrieved context, Drive text, text to embed | Nothing leaves the machine |
| **CUBE's Supabase** (`*.supabase.co`) | Your sign-in token. Chat titles and messages, including text pasted into a message (shown as a "Pasted text" chip). **For attached files: only the file name, MIME type and size** — never the extracted text. Manual project notes. **Embeddings (vectors) and the text of chat/note chunks.** The question's **vector** for search (not its text). Citation metadata (Drive file name, ID and link, plus a ~240-character snippet). | Drive file contents (beyond that snippet), Drive files themselves, your Google tokens, **attached file text** |
| **Google OAuth** (`accounts.google.com`, `oauth2.googleapis.com`) | Standard sign-in and token refresh | Prompts, chats |
| **Google Drive API** (`www.googleapis.com`) | Keyword search queries (2–3 short phrases the local model writes from your question), file IDs to export | Your full question, chats |
| **Update server** (public Supabase Storage bucket) | A request for `latest.json` and the update file | Anything about you or your data |
| **ollama.com registry** (Ollama itself, when downloading models; and the app, to show a model's download size before you pick it in Settings) | Model names | Anything about you or your data |

### On Drive snippets in citations

When an answer cites a Drive file, the source card (file name, link and a short snippet, about 240 characters) is saved with the assistant's message so teammates can see where the answer came from. Teammates who open the link still need Drive access to that file. If even snippets are too much for a given client, that's a one-line change in `src/features/03-drive-search/driveSearch.ts` (drop `snippet` for Drive sources). It's tracked in DECISIONS.

### On assistant answers

Assistant answers are saved like any other message. If an answer summarizes a Drive document, that summary is now in Supabase, visible to the project team. This is intended (it's how the team builds shared knowledge), but consultants should treat chats like any other shared project document. The same goes for long text pasted into the message box (e.g. meeting notes): it's saved with the message and visible to the project team. It isn't embedded for search.

### On attached files (#108)

You can attach PDF, DOCX, PPTX, XLSX, TXT and MD files to a message. The app extracts the file's text on your laptop using Ollama's local model support — the text is passed to the AI but **never sent to Supabase**. Only the file name, MIME type and size are saved with the message so the source card can appear in chat history. If you reload the app, the file text is gone (the chip shows "Not on this laptop"); the answer that used it remains in chat history unchanged. Attached file text is also excluded from the semantic search index (`indexExchange` skips file contexts).

## What stays only on the laptop

| Data | Where |
|---|---|
| Model weights | Ollama's model folder |
| Extracted Drive text cache | App data folder `drive-cache/` (clear it in Settings → "Clear Drive cache") |
| Supabase session, Google refresh token | OS keychain (Keychain Access on macOS, Credential Manager on Windows) |
| Cached remote config (model names) | Webview local storage. Not sensitive. |

## Things that are explicitly not allowed in this codebase

- Calling any hosted LLM API (OpenAI, Anthropic, Google AI, …)
- Uploading Drive file contents to Supabase or anywhere else
- Shipping the Supabase service-role key in the app
- Analytics or telemetry SDKs

CONTRIBUTING.md makes these review blockers.
