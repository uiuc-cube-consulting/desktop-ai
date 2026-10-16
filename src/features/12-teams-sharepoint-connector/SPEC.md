# 12 · Teams/SharePoint connector

> Status: **Not started** · Issue #2 · Labels: `type: feature`, `area: teams`, `difficulty: hard`, `needs decision`

_Updated Oct 16, 2026:_ execs set per-project fields in Admin → Projects & teams (#49); Word/PowerPoint/PDF/Excel extraction runs on the laptop via `extractDocument()` (#50, #59). Reuse both.

## Problem
Some clients share files through Teams rather than Drive. Consultants can't use those files with the assistant today.

## What to build
Live search of a project's Microsoft Teams channel files (SharePoint) via Microsoft Graph, alongside Google Drive, using the signed-in user's own Microsoft token.

## User story
As a consultant on a project whose client uses Teams, I want answers that cite files from our Teams channel, with my own Microsoft permissions, the same way Drive works.

## Acceptance criteria
- [ ] **First task (decision):** confirm whether CUBE's Teams is under the **university (Illinois) tenant** or an **org-owned tenant**, and whether a tenant admin will approve an app registration with `Files.Read.All` / `Sites.Read.All` (delegated). Write the answer in this issue and in docs/DECISIONS.md before coding
- [ ] Desktop OAuth with MSAL-style PKCE + loopback (reuse `oauthLoopback` and `pkce.ts`), refresh token in the keychain (separate key from Google)
- [ ] Per-project config: `projects.teams_drive_id` + `teams_folder_path` (or a site/channel reference). Execs set it (admin console or SQL)
- [ ] Search with Graph `driveItem: search` scoped to that folder; extract text from Word/PowerPoint via Graph conversion (`?format=pdf` is not text: investigate `/content` + the extraction from issue 15) or skip with a "not yet supported" card
- [ ] Results flow through the same `RetrievedContext` / `Source` types with a new `kind: 'teams'` and card icon
- [ ] Graceful expiry handling like `GoogleAuthExpiredError`
- [ ] PRIVACY.md updated with the Microsoft Graph destination

## Files you'll likely touch
- `src/features/12-teams-sharepoint-connector/*` (new)
- `src/lib/auth/microsoft.ts` (new)
- `src/lib/types.ts` (Source union)
- `src/features/02-rag/answer.ts, retrievalScope.ts` (+ tests)
- `src/features/02-rag/SourceCards.tsx`
- `src-tauri/capabilities/default.json` (allow graph.microsoft.com, login.microsoftonline.com)
- `src-tauri/tauri.conf.json` (CSP connect-src)
- `supabase/migrations/<new>_teams.sql`
- `docs/PRIVACY.md, docs/DECISIONS.md, SETUP.md`

## Data model changes
New nullable columns on `projects` for the Teams location. RLS unchanged (exec write already covers projects). Regenerate types.

## Access-rule implications
Same model as Drive: the user's own token. Never store file contents in Supabase.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
Vitest with a fake fetch for Graph search + token refresh (mirror `driveSearch.test.ts` and `google.test.ts`). `retrievalScope` tests updated.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- University tenants often block user consent for third-party apps: this is why the decision comes first
- Graph search has different query syntax from Drive; escape user text
- Tokens for work/school accounts can be revoked by conditional-access policies; handle `interaction_required`

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
