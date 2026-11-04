# 02 · RAG: spec

## Problem
A local 4–8B model knows nothing about the client. Without context it guesses.

## Goal
Ground answers in the project's own notes, chats and Drive files, with visible, clickable citations. Say "I don't know" rather than invent.

## Scope (built)
- **Scope:** `retrievalScope(chat, project)`: project chat → `[project_id]` + its Drive folder; exec cross-project chat → all readable projects, no Drive. See DECISIONS "Retrieval scope".
- **Vector search:** `nomic-embed-text` (768-d) on the laptop → `match_chunks(vector, project_ids, match_count, embed_model)`. Similarity floor 0.35. Chunks from the same source are merged into one citation. The current chat is excluded.
- **Prompt:** system prompt + last 10 messages + `<sources>` block (`<source id="n" label="…">`) + question. Budget: 14k chars of sources, 4k per source. Delimiter look-alikes are stripped from source text.
- **Guardrails:** invalid `[n]` markers are removed. A "no sources matched" notice is shown. The model is told never to name a file, document or person that isn't in the sources or the question, and if an answer still names one (`unknownFileMentions`), a warning says it may not exist. Earlier chats are labelled "past AI answer, may be wrong" and ranked below notes and Drive in the system prompt.
- **Indexing:** after every answer (not stopped ones), `Chat: title / Q / A` → ~1,500-char chunks with 200-char overlap → embeddings → `chunks`. `project_id` is set by a DB trigger.
- **Notes:** delete + re-insert chunks on save. `backfillNoteIndex` fills gaps for the current `embed_model`, de-duplicated per project.

## Data model
`chunks` + `match_chunks` (migration `…05_rag.sql`).

## Decisions
See DECISIONS: retrieval scope, SECURITY INVOKER search, trigger-set project_id, small-model guardrails.

## What's left
- Re-embed **chat** chunks after an `embed_model` change: [#23](https://github.com/uiuc-cube-consulting/desktop-ai/issues/23).
- Hybrid search (keyword + vector) and re-ranking.
- Answer feedback + retrieval eval set (team issues) to measure quality.
- Prevent bad answers from being indexed (e.g. only index answers with a 👍 or with ≥1 source). Needs the feedback feature.
