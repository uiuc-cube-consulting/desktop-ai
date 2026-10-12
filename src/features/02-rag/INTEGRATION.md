# 02 · RAG: integration

| File outside this folder | How it's used |
|---|---|
| `supabase/migrations/20261011000005_rag.sql` | `chunks` table, triggers, RLS, `match_chunks` |
| `src/lib/prompts/system.ts` | `SYSTEM_PROMPT` |
| `src/lib/ollama.ts` | `embed` (Embedder interface) |
| `src/lib/types.ts` | `Source`, `RetrievedContext` |
| `src/lib/auth/google.ts` | `GoogleAuthExpiredError` (Drive auth handling in `answer.ts`) |
| `src/features/03-drive-search/driveSearch.ts` | `searchDrive` called from `gatherContext` |
| `src/features/01-chat/useChat.ts` | calls `gatherContext`, `buildMessages`, `stripInvalidCitations`, `indexExchange` |
| `src/features/01-chat/MessageList.tsx` | renders `SourceCards` |
| `src/features/04-project-notes/ProjectInfo.tsx` | `reindexNote`, `backfillNoteIndex` |

**Config:** `embed_model`, `retrieval_match_count`, `drive_max_files`.
