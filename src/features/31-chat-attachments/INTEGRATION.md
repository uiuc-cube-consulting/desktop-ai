# Integration guide — chat file attachments (#108)

This document describes every touch point between the `31-chat-attachments` feature and the rest of the codebase.

## `src/lib/pastedText.ts`

- Added `FileAttachment` interface: `{ kind: 'file', name: string, mime: string, size: number }`.
- Added `Attachment = PastedText | FileAttachment` union.
- `parseAttachments` now returns `Attachment[]` and parses both kinds. Any `file` row that contains a `text` field is **rejected** (privacy invariant).

## `src/lib/types.ts`

- `Source` union extended with `{ kind: 'file', name, mime, size }`.

## `src/features/01-chat/chatApi.ts`

- `Message.attachments` and `addMessage`'s `extra.attachments` now use `Attachment[]` (was `PastedText[]`).

## `src/features/01-chat/useChat.ts`

- New state: `sessionFiles: FileContext[]` (exposed to `ChatView`).
- New ref: `msgFilesRef: Map<string, FileContext[]>` — maps user-message ID → file contexts.
- `send(question, pastedAttachments?, fileContexts?)` — saves file attachments (no text) to DB, stores file contexts in `msgFilesRef`, passes all session files to `answer()`.
- `answer(chat, question, history, pastedAttachments, allFileContexts)` — fits file texts to budget, builds `fileSources`, passes `fileContexts` to `buildMessages`.
- `regenerate()` — passes all session files from `msgFilesRef` to `answer()`.

## `src/features/01-chat/Composer.tsx`

- New Paperclip button triggers a hidden `<input type="file">`.
- Drag-and-drop zone on the outer composer border.
- `FileChipState[]` state: reading → ready / error.
- Updated `onSend` signature: `(text, PastedText[], FileContext[])`.

## `src/features/01-chat/ChatView.tsx`

- Passes `sessionFiles={c.sessionFiles}` to `MessageList`.
- Updated `onSend` to pass 3 args.

## `src/features/01-chat/MessageList.tsx`

- Renders `AttachmentChip` for `kind === 'file'` attachments.
- Sets `unavailable` when the file is not in `sessionFiles`.

## `src/features/02-rag/buildPrompt.ts`

- `buildMessages` accepts `fileContexts?: FittedFileText[]`.
- File contexts are appended to the `<sources>` XML block after RAG sources.
- `sourceLabel` handles the `'file'` kind.

## `src/components/SourceCard.tsx`

- File icon, `'Attached file'` label, KB size subtitle.
- Snippet area: "Read on this laptop · text not stored".

## `src/features/02-rag/SourceCards.tsx`

- `open()` for `kind === 'file'` is a no-op (no URL).

## Dev / gallery

- `src/dev/UiGallery.tsx` — Section `#attachments` shows all 4 chip states.
- `src/dev/LongContent.tsx` — Long-filename AttachmentChip in the dialogs specimen.

## `src-tauri/tauri.conf.json` (outside this feature folder)

- Added `"dragDropEnabled": false` to the main window config.
- **Why:** Tauri v2 intercepts file-drop events at the native level by default, swallowing the browser `drop` event before the HTML handler in `Composer.tsx` can receive `dataTransfer.files`. Disabling this lets standard HTML drag-and-drop work in the WebView without any Rust changes. See `docs/DECISIONS.md`.

## No DB migration needed

`messages.attachments` (jsonb) already exists from #90. The new `file` shape is validated in `parseAttachments`.
