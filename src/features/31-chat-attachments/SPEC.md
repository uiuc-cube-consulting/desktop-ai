# 31 · Attach documents to a chat

> Status: **In progress** · Issue #108 · Labels: `type: feature`, `area: chat`, `area: desktop`, `difficulty: medium`

## Problem
Consultants often have the file on their laptop: a client's PDF, an interview transcript, last year's deck. It isn't in the project's Drive folder (yet). Today the only way to ask about it is to copy and paste its text, which is slow, loses structure, and **saves the whole text to Supabase** as pasted text.

## What to build
Drag files into the message box (or use an **Attach** button) to ask about them. The app reads them **on the laptop**, using the extraction code that already reads Drive files (`src-tauri/src/extract.rs`). Each file shows as an attachment chip. The model gets the file's text for that question.

**Only the message, the chip (name, type, size) and the answer are saved to Supabase. The file's text never is.**

## User story
As a consultant, I want to drop the client's RFP PDF into the chat and ask "what are the evaluation criteria?", without the RFP's text being copied into CUBE's database.

## Acceptance criteria
- [x] **Add files** by dragging onto the composer, or with an **Attach** button that opens a file picker. Supported: PDF, DOCX, PPTX, XLSX, TXT and MD. Each file can be up to 20 MB, and up to 5 files per message.
- [x] **Chips:** each file shows as a chip with an icon, name, type and size. It can be removed before sending. While the file is read it shows a reading state, and if the file can't be read it shows an error ("No text found: scanned PDF?"). Long names truncate, per [UI_GUIDELINES](../../../docs/UI_GUIDELINES.md#long-content).
- [x] **Reading happens on the laptop.** PDF, DOCX, PPTX and XLSX go through `extract_document`; TXT and MD are read as UTF-8. The text is capped with the same budget as pasted text (`fitAttachments`). A file that's too long is truncated, with a warning saying how much was used.
- [x] **The model** gets the file text as a numbered source (`[n] filename (attached)`), so answers cite it and a source card appears.
- [x] **Saved to Supabase:** `messages.attachments` gets `{ kind: 'file', name, mime, size }`, with **no text**. The source card snippet for an attached file is **not saved** either: it's shown live, then stored with its name only.
- [x] **Later in the chat:** follow-up questions in the same session still use the file. After a reload (or for teammates) the chip shows "Not on this laptop: attach it again to ask about it". The text is kept only in memory for the open chat, never in Supabase or on disk.
- [x] [docs/PRIVACY.md](../../../docs/PRIVACY.md) and [docs/WHATS_SHARED.md](../../../docs/WHATS_SHARED.md) explain that attached files are read on the laptop, and that only their name, type and size are shared, plus the answer, which may summarize them.
- [x] Tests as below.

## What's left
- UI screenshot tests (reading/ready/error/unavailable chips at 1280×800)
- pgTAP constraint confirming file attachments with a `text` field are rejected at the DB level (optional hardening)

## Files you'll likely touch
- `src/features/31-chat-attachments/*`: `fileAttachments.ts` (+ test), `AttachmentChip.tsx`
- `src/features/01-chat/Composer.tsx` (drop zone, Attach button), `useChat.ts` (sources), `MessageList.tsx` (chips)
- `src/lib/pastedText.ts`: generalize `parseAttachments` to the `file` kind
- `src/lib/native.ts`: `extractDocument` already exists. Add a file picker with `tauri-plugin-dialog`, open only.
- `src-tauri/capabilities/default.json`, `docs/PRIVACY.md`, `docs/WHATS_SHARED.md`

## Data model changes
None: `messages.attachments` (jsonb array) already exists from #90. A new element shape, `{ kind: 'file', name, mime, size }`, is validated in `parseAttachments`. Consider a pgTAP check that a `file` attachment with a `text` field is rejected, if you add a database constraint for it.

## Access-rule implications
None new. Chips follow the message's existing visibility.

## Test expectations
- Vitest: attachment parsing (old pasted-text rows still load), the budget and truncation warning, and that the object we save has no `text` field.
- Rust: `extract_document` already covers the formats; add a TXT/MD path test if that moves to Rust.
- UI: screenshots of the drag-over state, chips (reading, ready, error) and the reloaded "Not on this laptop" chip, at 1280×800.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- In Tauri, drag-and-drop gives file **paths** through the window's drag-drop event, not browser `File` objects. Read the file in Rust and pass bytes to `extract`, so the webview never needs filesystem access.
- The answer can quote or summarize the file, and the answer *is* saved. Say so in the privacy docs; don't promise more than that.
- Don't index attached-file text for search (`indexExchange` must skip it).

## Read first
- `src/lib/pastedText.ts` and `supabase/migrations/20261028000001_message_attachments.sql`: the pasted-text attachments this builds on
- [docs/PRIVACY.md](../../../docs/PRIVACY.md), [CONTRIBUTING.md](../../../CONTRIBUTING.md)
