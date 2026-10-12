# 03 · Live Google Drive search

Searches the project's Drive folder (and subfolders) at question time, as the signed-in user. The local model rewrites the question into 2–3 keyword queries. We run Drive `files.list` with `fullText contains`, take the top few files, and export Google Docs/Sheets/Slides to text. The text is cached on disk by `fileId:modifiedTime` and trimmed to fit the context window. PDF/DOCX/PPTX show up as "not yet supported" source cards.

```
03-drive-search/
  queryRewrite.ts    prompt + forgiving parser for the model's keyword queries (+ test)
  driveClient.ts     Drive v3: list subfolders, search, export/download; q escaping
  driveSearch.ts     orchestration, ranking, folder-tree cache, disk cache (+ test)
```

**Test:** `npx vitest run src/features/03-drive-search` (Drive is faked, no network).
**Manual test:** link a folder you can access (`update projects set drive_folder_id = '<id>'`), connect Google in the Tauri app, and ask about a doc in it.
