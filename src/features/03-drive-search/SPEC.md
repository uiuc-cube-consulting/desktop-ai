# 03 · Drive search: spec

## Problem
Client material lives in Drive. Copying it into a shared index would bypass Drive's per-person permissions.

## Goal
Find the 2–3 most relevant files in the project's folder at question time, read them on the laptop, and cite them.

## Scope (built)
- Query rewriting with the chat model (`QUERY_REWRITE_PROMPT`). The parser accepts JSON arrays, fenced JSON, bullets and numbered lines, ignores `<think>`, dedupes, caps at 3, and falls back to keywords from the question.
- Folder tree: BFS from `projects.drive_folder_id`, max 60 folders, cached per session. Search uses batches of 20 parents per query.
- Ranking: reciprocal rank summed across queries. Top `drive_max_files` (default 3).
- Extraction: Docs → `text/plain`, Slides → `text/plain`, Sheets → `text/csv` (first sheet), `text/*` → download. Everything else → `unsupported`.
- Cache: Rust `cache_get/put` in `<app data>/drive-cache/<sha256(key)>.txt`. Settings has "Clear Drive cache".
- Auth: 401, `invalid_grant` or missing scope → `GoogleAuthExpiredError` → the chat shows "Reconnect Google". The answer continues without Drive.
- Shared drives supported (`supportsAllDrives`).

## Decisions
Live read, never stored in Supabase. See DECISIONS and PRIVACY.

## What's left
- PDF / DOCX / PPTX extraction: built in [#5](https://github.com/uiuc-cube-consulting/desktop-ai/issues/5) (`15-drive-file-extraction`).
- All Sheet tabs + most-relevant excerpt instead of the first N characters: [#25](https://github.com/uiuc-cube-consulting/desktop-ai/issues/25).
- Cache size limit / eviction.
