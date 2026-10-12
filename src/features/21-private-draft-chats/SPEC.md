# 21 · Private draft chats

> Status: **Not started** · Issue #11 · Labels: `type: feature`, `area: chat`, `area: rls/security`, `needs decision`

## Problem
Every chat is visible to the project team (and leads/execs). That builds shared knowledge, but people may self-censor, or avoid the tool for half-formed questions.

## What to build
Decide whether to allow a "not shared with project" mode for chats, and if yes, build it.

## User story
As a consultant, I want to try a rough idea without the whole project seeing it, then share it if it turns out useful.

## Acceptance criteria
- [ ] **Decision first (execs):** allow private chats? If yes: are they visible to execs? Are they used for retrieval (suggest: only for the owner)? Can they be made shared later? Write the decision in this issue and in docs/DECISIONS.md
- [ ] If yes: `chats.visibility` (`project` | `private`), toggle in the chat header, private badge in the sidebar
- [ ] RLS: private chats readable only by the owner (and execs if decided); their messages and chunks follow
- [ ] `match_chunks` returns private chunks only to their owner
- [ ] ACCESS_MODEL.md updated

## Files you'll likely touch
- `supabase/migrations/<new>_private_chats.sql`
- `supabase/tests/<new>_private_chats_test.sql`
- `src/features/01-chat/*`
- `docs/ACCESS_MODEL.md, docs/DECISIONS.md`

## Data model changes
`chats.visibility` enum, default `project`.

## Access-rule implications
This **changes the access model**. Every chats/messages/chunks policy must be revisited, and every changed policy needs allow + deny tests.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
pgTAP: teammate, PM, (exec per decision) can't read a private chat, its messages, or its chunks; owner can; flipping to shared makes it visible.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Trade-off to put in front of execs: knowledge sharing (the whole point of project chats) vs. people self-censoring or using unsafe tools instead
- Chunks carry `project_id` but not visibility: you'll need to copy visibility onto chunks (trigger) or join to chats in the policy

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
