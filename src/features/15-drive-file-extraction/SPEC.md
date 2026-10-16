# 15 · PDF / DOCX / PPTX extraction for Drive files

> Status: **Built** (v1.0). See README.md and INTEGRATION.md · Issue #5 · Labels: `type: feature`, `area: drive`, `difficulty: medium`

## Problem
A lot of client material is PDFs and Office files. Today they're found but unreadable.

## What to build
Read text from PDF, Word (.docx) and PowerPoint (.pptx) files found by Drive search, instead of showing "not yet supported" cards.

## User story
As a consultant, when the assistant finds the client's PDF report in our Drive folder, I want it to actually read and cite it.

## Acceptance criteria
- [x] `extractionFor()` handles `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `...presentationml.presentation`
- [x] Extraction runs **on the laptop** (Rust crate or a JS library bundled in the app); nothing is uploaded
- [x] Size limits: skip files over a configurable size (e.g. 20 MB) with a clear card message
- [x] Extracted text goes through the existing disk cache (`fileId:modifiedTime`)
- [x] Scanned PDFs (no text layer) show "no extractable text" rather than an empty source
- [x] Vitest tests with small fixture files committed under `src/features/15-drive-file-extraction/fixtures/` (fake content only)

## Files you'll likely touch
- `src/features/03-drive-search/driveClient.ts` (`extractionFor`, `extractText`)
- `src/features/15-drive-file-extraction/*` (new extractors)
- `src-tauri/src/* + Cargo.toml` (if extracting in Rust; add a command)
- `src/features/03-drive-search/driveSearch.test.ts`

## Data model changes
None.

## Access-rule implications
None (same Drive token, same local-only processing).

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
Extractor unit tests with fixtures; driveSearch test showing a PDF now yields text.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Download binary files with `alt=media` (not export)
- Rust options: `pdf-extract` / `lopdf` for PDF; DOCX/PPTX are zip + XML (`zip` + `quick-xml`). JS options (pdf.js) add bundle weight: compare
- Don't block the UI thread: large PDFs should extract in Rust or a worker

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
