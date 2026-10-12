# 01 · Chat: integration

| File outside this folder | How it's used |
|---|---|
| `src/App.tsx` | Renders `Sidebar`, `ChatView`, `NewChatPicker`. Keys `ChatView` per chat/draft so state resets. |
| `src/lib/session.tsx` | `useSession()`: user, memberships, projects, access, config |
| `src/lib/access.ts` | `defaultProjectForNewChat`, `Access` (UI mirror of RLS) |
| `src/lib/ollama.ts` | `chatStream`, `complete` |
| `src/lib/supabase.ts` | typed client |
| `src/features/02-rag/*` | `gatherContext`, `buildMessages`, `stripInvalidCitations`, `indexExchange`, `SourceCards` |
| `src/features/03-drive-search/*` | `DriveClient` + deps for Drive search |
| `src/features/05-prompt-templates/*` | template menu + form in the composer |
| `src/features/06-setup-and-models/SignIn.tsx` | "Reconnect Google" button |

**Config:** `chat_model` / `chat_model_small` (via `useBackgroundModelSync`), `retrieval_match_count`, `drive_max_files`.
**Database:** `chats`, `messages`, `profiles` (owner names).
