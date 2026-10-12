# 04 · Project notes: spec

## Problem
Key project facts (scope, contacts, decisions) live in people's heads, and the assistant can't see them.

## Goal
A simple place for PMs/SCs to write down project context that the whole team, and the assistant, can use.

## Scope (built)
- List grouped by category, newest first. Markdown rendered.
- Create/edit with title (≤ 200 chars), category and body (plain textarea).
- Delete with confirm.
- Write controls only shown when `access.canWriteNotes(projectId)`. The DB enforces the same rule.
- On save: `reindexNote` (background). On open, for writers: `backfillNoteIndex` (background).
- Shows project client, semester, status, description and the Drive folder link state.

## Data model
`project_notes` (see DATA_MODEL).

## What's left
Rich markdown editor with preview, pinning and note history: team issue "Project notes upgrade".
