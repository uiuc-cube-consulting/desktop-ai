# 02 · RAG (retrieval with citations)

For each question this feature embeds the question **locally**, searches the project's chats and notes in Supabase (`match_chunks`), and merges in live Drive results. It numbers the sources and builds a prompt that tells the model to cite `[1]`, `[2]` and to say when it doesn't know. After each answer it chunks and embeds the exchange in the background. Notes are re-embedded on save and backfilled when a lead opens Project info.

```
02-rag/
  retrievalScope.ts     THE place that decides what a chat searches (+ test)
  retrieve.ts           embed question → match_chunks → merge per source (+ test)
  answer.ts             gatherContext(): chunks + Drive in parallel, warnings (+ test)
  buildPrompt.ts        budgets, <sources> block, citation helpers (+ test)
  chunking.ts           paragraph-aware overlapping chunks (+ test)
  indexer.ts            indexExchange, reindexNote, backfillNoteIndex (+ test)
  SourceCards.tsx       clickable cards: chat / note / Drive
  sourceProject.ts      project name shown on chat/note cards in cross-project chats (+ test)
```
System prompt: `src/lib/prompts/system.ts`.

**Test:** `npx vitest run src/features/02-rag`. Database side: `supabase/tests/050_chunks_and_match_test.sql`.
