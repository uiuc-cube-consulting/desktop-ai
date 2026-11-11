# 31 · Chat file attachments

Attach PDF, DOCX, PPTX, XLSX, TXT and MD files to a chat message. The file is read on the laptop; only its name, MIME type and size are saved to Supabase.

## How it works

1. The user drops a file on the Composer or clicks the Paperclip button.
2. `extractFileText` reads the file: plain-text mimes use the browser's `File.text()`, binary formats call `extractDocument` (Rust via Tauri).
3. The chip transitions: **reading → ready** (or **error** if the file can't be read).
4. On send, `useChat.send()` saves `{ kind: 'file', name, mime, size }` to `messages.attachments` — **no text**. File contexts are kept in `msgFilesRef` for the session.
5. `answer()` fits file texts into the remaining budget (after pasted text), builds `fileSources: Source[]`, and passes `fileContexts` to `buildMessages`. The model sees file text as `<source id="N" label="Attached file: 'name'">` entries.
6. The source card for a file kind shows "Read on this laptop · text not stored".
7. On reload the attachment column shows the chip with `unavailable=true` ("Not on this laptop").

## Files

| File | Purpose |
|------|---------|
| `fileAttachments.ts` | Constants, types, `extractFileText`, `fitFileTexts`, `fileWarnings` |
| `fileAttachments.test.ts` | Vitest unit tests |
| `AttachmentChip.tsx` | Chip component: reading / ready / error / unavailable states |

## Privacy invariant

`parseAttachments` in `src/lib/pastedText.ts` **rejects** any `file` attachment that has a `text` field. This is a code-level safeguard against accidentally saving file text.

See [docs/PRIVACY.md](../../../docs/PRIVACY.md) and [docs/DECISIONS.md](../../../docs/DECISIONS.md).
