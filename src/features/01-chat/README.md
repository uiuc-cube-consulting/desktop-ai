# 01 · Chat

Project-scoped chat. The sidebar groups chats as semester → project → chats. New chats are filed into your current project automatically (with a picker if you're on several, and a "Cross-project" option for execs). Answers stream from Ollama with markdown, citations and source cards. You can stop, regenerate, rename and delete. Every message is saved to Supabase as it happens, and each finished Q/A is indexed for retrieval in the background.

```
01-chat/
  chatApi.ts            Supabase reads/writes for chats + messages
  useChat.ts            send → retrieve → stream → save → index; stop; regenerate
  ChatView.tsx          header (rename/delete), messages, warnings, composer
  MessageList.tsx       message column; answers render via components/Markdown (citations, code copy)
  ProjectPage.tsx       project header + Chats / Project info tabs
  Composer.tsx          input, "/" template menu, Send/Stop
  Sidebar.tsx           semester → project → chats; "Browse all projects"
  sidebarModel.ts       pure grouping logic (+ test)
  NewChatPicker.tsx     project picker for new chats
```

**Run:** `npm run tauri dev`, then sign in as `c1.acme@cube.test` (dev login).
**Test:** `npx vitest run src/features/01-chat`. Access rules for chats are tested in `supabase/tests/020_chats_test.sql` and `030_messages_test.sql`.
