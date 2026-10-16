# 19 · Export chat / answer to Google Doc

> Status: **Not started** · Issue #9 · Labels: `type: feature`, `area: drive`, `area: chat`, `difficulty: medium`

_Updated Oct 16, 2026:_ v1.0 ships in Google's Testing mode with only `drive.readonly` (#47). Ask for `drive.file` only on first export (incremental consent), and update INSTALL.md and PRIVACY.md.

## Problem
Answers usually end up in a deliverable; copy-paste loses formatting and sources.

## What to build
One click to export an assistant answer (or a whole chat) to a new Google Doc in the project's Drive folder, preserving headings, lists, tables and source links.

## User story
As a consultant, I want to export this market-sizing answer to a Google Doc in our project folder so I can edit it with my team.

## Acceptance criteria
- [ ] "Export to Google Doc" on each assistant message and in the chat header (whole chat)
- [ ] Creates the doc via Drive `files.create` with HTML → Google Doc conversion (upload `text/html` with `mimeType: application/vnd.google-apps.document`) in the project's Drive folder, or My Drive if none
- [ ] Citations become footnotes or a "Sources" section with links
- [ ] Opens the new doc in the browser
- [ ] Needs a scope that allows creating files: add `drive.file` (create/edit only files the app creates) and handle the incremental-consent prompt

## Files you'll likely touch
- `src/features/19-export-to-google-doc/*` (markdown → HTML, create file)
- `src/lib/auth/google.ts` (scopes, incremental consent)
- `src/features/01-chat/MessageList.tsx, ChatView.tsx`
- `docs/PRIVACY.md` (new write to Drive)

## Data model changes
None.

## Access-rule implications
Writes go to Drive with the user's own token; folder permissions decide who sees the doc.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
Vitest: markdown → HTML conversion including tables and citation links; fake-fetch test of the upload request.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- `drive.readonly` can't create files. Asking for `drive.file` triggers re-consent: do it only when the user first exports
- Changing scopes affects Google verification (see the OAuth decision issue)

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
