# Issue audit (October 16, 2026)

Every open issue, checked against `main` after the v1.0 build (PRs #44–#59 and #36) and [SHIP_PLAN.md](SHIP_PLAN.md).

**What "claimed" means:** someone other than the maintainer (@recalculator) is assigned, has said they're taking it, or has an open PR. Claimed issues are never closed, reassigned or rescoped. If one is affected by recent work, its owner gets a comment instead.

**Milestones after this audit:**

| Milestone | Holds |
|---|---|
| **v1.0 Launch** (due Oct 29) | What launch really needs |
| **v1.1** (first month after launch) | |
| **Backlog** | Everything else (renamed from "Post-launch") |

The old v0.1, v0.2 and v0.3 milestones are emptied and closed.

## Summary

| Classification | Issues |
|---|---|
| Done | #30 (closed by PR #36 during this pass) |
| Partly done → rewritten | #3, #15, #20, #21, #29, #40, #41 |
| Duplicate → closed | #22 (replaced by #61–#63 and the role scripts #64–#66) |
| Still valid → updated to today's code | #2, #4, #6, #7, #9, #27, #32, #42 |
| Still valid, no change needed | #8, #11, #12, #13, #14, #16, #17, #24, #26 |
| Claimed (left alone) | #28 (@tvisham), #34 (@andrewpm-personal) |
| Tracker | #43 (updated to match the new v1.0 Launch milestone) |

New issues for the remaining launch work (testing, docs, content, ops) are listed at the end.

## Every open issue

| Issue | Title | Classification | Evidence | Action |
|---|---|---|---|---|
| #2 | Teams/SharePoint connector | Still valid (blocked on decision) | It says execs set the Teams folder "in the admin console or SQL", and that Word/PowerPoint need "the extraction from issue 15". The admin console exists (#49) and so does Office extraction (`src-tauri/src/extract.rs`, #50). | Update file references. → **Backlog** |
| #3 | Semester rollover & archive | **Partly done** | #49 added creating and editing semesters, an atomic `set_current_semester()`, and per-project status editing in Admin. Not built: an end-of-semester flow (bulk complete/archive), carrying teams over, an archive view, and blocking new chats in archived projects. | Rewrite to only what's left; update SPEC. → **v1.1** (needed before Spring 2027 starts) |
| #4 | Exec dashboard & org-wide search | Still valid | Nothing built. There's now an exec Admin page (#49) and cross-project chats already run `match_chunks(project_ids => null)`. | Update: put it under Admin; reuse the existing pieces. → **Backlog** |
| #6 | On-device document index | Still valid | #59 now embeds long Drive files **at question time** and caches their vectors on disk (`03-drive-search/excerpt.ts`). An index would extend that cache to whole folders ahead of time. | Update to build on `excerpt.ts`. → **Backlog** |
| #7 | Prompt/skill library editor | Still valid (overlap) | Its last criterion ("add at least 5 templates via a migration") overlaps the new launch-content issues. | Drop template-writing from #7 (it moves to the content issues); editor only. → **Backlog** |
| #8 | Project notes upgrade | Still valid | Notes are unchanged since the foundation. | Fix labels (it had two difficulties). → **Backlog** |
| #9 | Export chat / answer to Google Doc | Still valid | Needs the `drive.file` scope. Since #47 (Testing mode), adding a scope means everyone re-consents on next sign-in. | Add that note. → **Backlog** |
| #11 | Private draft chats | Still valid (needs exec decision) | — | → **Backlog** |
| #12 | Audit log | Still valid | — | → **Backlog** |
| #13 | Answer feedback | Still valid | It wants the buttons in the assistant footer next to Regenerate, which is still where `lastAssistantFooter` lives. | → **v1.1** (the first quality signal after launch) |
| #14 | Retrieval eval set | Still valid | — | → **Backlog** |
| #15 | macOS notarization & Windows code signing | **Partly done** | #58 ad-hoc signs macOS builds, so Apple-chip Macs no longer call the app "damaged". Notarization, Windows signing and the cost decision remain. The verification step still described the old right-click → Open flow. | Rewrite; update SPEC. → **Backlog** (needs an exec cost decision) |
| #16 | Model picker & performance mode | Still valid | — | → **v1.1** (depends on what the 8 GB performance check finds) |
| #17 | UI polish: theme toggle, shortcuts, motion | Still valid | — | → **Backlog**, `good first issue` |
| #20 | E2E test with a real OAuth client | **Partly done** | Code side done in #48 (unticked Drive scope, cancel, the "Access blocked" hint). The real end-to-end run waits for the production setup (#41). | Rewrite as a step-by-step test checklist (`type: testing`). → **v1.0** |
| #21 | First release dry run | **Partly done** | #58 sets v0.9.0 and ad-hoc signing; #55 publishes download links. The title still said v0.1.0 → v0.1.1. Waiting on the signing key and secrets (#41). | Rewrite for v0.9.0 → v0.9.1 (`type: ops`). → **v1.0** |
| #22 | Smoke test on Windows and Intel Macs | **Duplicate** | Replaced by three install tests (one per platform) plus the role scripts. | Closed; replaced by #61, #62, #63 and #64–#66. |
| #24 | Sidebar pagination + live refresh | Still valid | — | → **v1.1** |
| #26 | Simple sign-in for returning users | Still valid | `Shell` in `App.tsx` still shows `FirstRun` when the session is gone. | → **v1.1**, `good first issue` |
| #27 | Model download size + cancel | Still valid (stale file) | It lists `src/lib/ui.tsx`, which the design pass removed. | Fix the files. → **v1.1**, `good first issue` |
| #28 | "Copy answer" button | **Claimed** (@tvisham, Oct 14) | Still accurate: the assistant footer is in `MessageList.tsx`. No branch or PR yet. | Leave alone. → **v1.1** (milestone only) |
| #29 | Screenshots and a GIF for README/SETUP | **Partly done** | The README has a hero screenshot, and `docs/screenshots/` covers every screen (#35). Missing: a short GIF and SETUP visuals. The issue asks for a `docs/images/` folder, which no longer fits. | Rewrite to just the GIF and SETUP images. → **v1.1**, `good first issue` |
| #30 | Project name on source cards | **Done** | PR #36 merged. | Closed automatically. |
| #32 | Swap the wordmark for the real logo | Still valid | `Logo.tsx` TODO is unchanged. The website repo is public. | Small refresh. → **v1.0** (polish), `good first issue` |
| #34 | `stripInvalidCitations` and grouped citations | **Claimed** (@andrewpm-personal, Oct 13) | Still accurate: `stripInvalidCitations` in `02-rag/buildPrompt.ts` is unchanged on `main`. No branch or PR yet; quiet since Oct 13. | Leave alone; follow up if still quiet on Oct 18. → **v1.1** (milestone only) |
| #40 | Install guide for non-engineers | **Partly done** | The guide merged in #54. Left: screenshots, the Supabase project ref in the download links, and the Help line. | Rewrite to just that (`type: docs`, no code needed). → **v1.0** |
| #41 | Production setup | Partly the maintainer's own | Steps A–C (Supabase project, Google OAuth client, signing key and secrets) need the account owner. D–E (CODEOWNERS, branch protection, people) can be delegated. | Rewrite to A–C only; D–E become new `type: ops` issues. → **v1.0** |
| #42 | Pilot install with non-engineers | Still valid | It now has concrete test scripts to run. | Rewrite as the pilot coordinator's checklist (`type: testing`). → **v1.0** |
| #43 | v1.0 launch checklist | Tracker | — | Update to the new v1.0 Launch milestone. |

## New issues

These are the remaining launch tasks as standalone pieces. Most need no code.

| Area | Issues |
|---|---|
| **Testing** (no code needed) | #60 test project + Drive folder · #61 install test: Apple Silicon Mac · #62 install test: Intel Mac · #63 install test: Windows · #64 consultant script · #65 PM/SC script · #66 exec script · #67 Drive file types · #68 access-rules spot check · #69 8 GB performance check |
| **Docs** (no code needed) | #70 "What's private and what's shared" · #71 member FAQ · #72 launch announcement |
| **Content** | #73 write 5–10 prompt templates (PMs) · #74 add them to the app (engineer) · #75 load the real Fall 2026 projects and teams in Admin |
| **Ops** | #76 recruit pilot testers · #77 member roster · #78 Google test users · #79 CODEOWNERS · #80 watch Actions/Supabase usage · #81 release v1.0.0 · #82 branch protection plan (v1.1) |

Everything open is on the [Desktop AI project board](https://github.com/orgs/uiuc-cube-consulting/projects/1).

Testers use the new **Test report** issue template (`.github/ISSUE_TEMPLATE/test_report.yml`).
