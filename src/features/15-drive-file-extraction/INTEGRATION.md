# 15 · Drive file extraction: integration

| File | How it's used |
|---|---|
| `src-tauri/src/extract.rs` | `extract_document` command: raw bytes in the IPC body, `format` header (`pdf`/`docx`/`pptx`) |
| `src-tauri/src/lib.rs` | registers the command; `context()` is shared with the IPC test |
| `src/lib/native.ts` | `extractDocument(bytes, format)` (Tauri only) |
| `src/features/03-drive-search/driveClient.ts` | `extractionFor()` returns `{ kind: 'document', format }`; `DriveClient` takes an optional extractor and downloads with `alt=media`; listing now asks for `size` |
| `src/features/03-drive-search/driveSearch.ts` | 20 MB limit, "no text"/"couldn't read" cards (`UNREADABLE`), caching |
| `src/features/01-chat/useChat.ts` | passes `extractDocument` to `DriveClient` inside Tauri (the browser build keeps showing cards) |
| `src/components/SourceCard.tsx` | unreadable cards show the specific reason |

**Database:** none. **Access rules:** none (same Drive token, local-only processing).
