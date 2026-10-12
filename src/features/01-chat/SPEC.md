# 01 · Chat: spec

## Problem
Consultants need an assistant they can use on NDA material, and the useful answers shouldn't disappear into one person's history.

## Goal
Chat that is fast, private (local model), and filed into the right project so the team builds shared memory.

## Scope (built)
- Sidebar: **My projects** (all semesters, current open by default) → chats, with project-mates' chats visible and marked. **Cross-project** for execs. **Browse all projects** for leads (read only) and execs.
- New chat: auto-filed via `defaultProjectForNewChat()` (single current project, or most recently used); otherwise a picker. Execs always get the picker, which includes Cross-project. The chat row is created on the **first message**, so there are no empty chats.
- Streaming with stop (saves the partial answer, marked "_(stopped)_"), regenerate (deletes the last answer, re-asks), rename, delete (owner only).
- Read-only view for chats you don't own.
- Title = first question (60 chars).
- Tokens/s shown under the last answer.

## Data model
`chats`, `messages` (see docs/DATA_MODEL.md). `messages.sources` holds `Source[]` (`src/lib/types.ts`).

## Decisions
- Filing is enforced in the DB (RLS + trigger), not just the picker. See DECISIONS.
- Chats are shared with the project by design. "Private drafts" is an open `needs decision` issue.

## What's left
- Sidebar search and filters: [#10](https://github.com/uiuc-cube-consulting/desktop-ai/issues/10).
- Pagination beyond 500 chats and live refresh: [#24](https://github.com/uiuc-cube-consulting/desktop-ai/issues/24).
- Edit a sent user message.
