# 15 · Drive file extraction (PDF, Word, PowerPoint)

Drive search used to find PDFs and Office files but couldn't read them. Now the app downloads them with the user's own Drive token and extracts the text **on the laptop**, in Rust (`src-tauri/src/extract.rs`). Nothing is uploaded anywhere.

| Format | How |
|---|---|
| PDF | `pdf-extract`. Scans with no text layer show a "No text found" card. |
| Word `.docx` | Unzip, read `word/document.xml` text runs, one line per paragraph |
| PowerPoint `.pptx` | Unzip, read every `ppt/slides/slideN.xml` in slide order, as "Slide N:" sections |
| Excel `.xlsx`, and **Google Sheets** (exported as .xlsx so every tab is read) | Each tab in tab order as "Sheet: name", one line per row, cells joined with ` | ` (up to 2,000 rows per tab) |

Limits: files over 20 MB aren't downloaded; one odd file becomes a card instead of failing the answer. Not supported: OCR, `.doc`/`.ppt`/`.xls`.

```
15-drive-file-extraction/
  fixtures/            tiny fake PDF/DOCX/PPTX files used by the Rust tests
    make_fixtures.py   regenerates them
src-tauri/src/extract.rs   the extractor + `extract_document` command (+ tests)
```

**Test:** `cd src-tauri && cargo test extract` (includes a test through real Tauri IPC with the app's capabilities). For a real file: `EXTRACT_FILE=~/Downloads/deck.pptx cargo test -- --ignored extract_file --nocapture`. JS side: `npx vitest run src/features/03-drive-search`.
