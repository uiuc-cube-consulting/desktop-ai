# Maintainer to-do

Things that still need doing but aren't features: accounts, keys, decisions and real-world testing. They came out of the issue cleanup on 2026-10-28, when task issues were closed so the board only tracks features. Each item links its closed issue, which still has the detailed checklist; reopen it if you want to track it there again.

Owner is @recalculator unless noted. **Never paste a secret, a member list or client material into GitHub.**

## Before members can use it

1. **Production setup, with Mann** ([#41](https://github.com/uiuc-cube-consulting/desktop-ai/issues/41)). Step-by-step values are in [SETUP.md](../SETUP.md#one-time-setup-of-a-hosted-environment-staging-or-production) and [SHIP_PLAN.md §3a](SHIP_PLAN.md).
   - [ ] Supabase: create the project (`us-east-2`), `supabase db push`, turn on the Before-User-Created hook, **turn off the Email provider**, create the public `app-releases` bucket, insert the first exec and the current semester.
   - [ ] Google Cloud: enable the Drive API, consent screen External + **Testing** with the 4 scopes, a **Desktop app** OAuth client, and the Supabase Google provider set up with it.
   - [ ] Release: generate and back up the updater key; set the 7 `PRODUCTION_*` secrets and the `TAURI_UPDATER_PUBKEY` variable (`gh secret list`, `gh variable list`).
   - [ ] Then prove it: real Google sign-in + Drive search against production ([#20](https://github.com/uiuc-cube-consulting/desktop-ai/issues/20)), the release dry run v0.9.0 → auto-update to v0.9.1 ([#21](https://github.com/uiuc-cube-consulting/desktop-ai/issues/21)), and the v1.0.0 release ([#81](https://github.com/uiuc-cube-consulting/desktop-ai/issues/81)). See [RELEASING.md](RELEASING.md).
2. **Real Windows install test** ([#63](https://github.com/uiuc-cube-consulting/desktop-ai/issues/63)). Windows passes CI but no person has installed it on a real laptop. Someone on a Windows 10/11 laptop that's never had the app follows [INSTALL.md](INSTALL.md) exactly: SmartScreen, Ollama, the firewall prompt at sign-in, staying signed in after a restart (Credential Manager entries), Check for updates. Ideally also an Apple Silicon Mac ([#61](https://github.com/uiuc-cube-consulting/desktop-ai/issues/61)), an Intel Mac ([#62](https://github.com/uiuc-cube-consulting/desktop-ai/issues/62)), and a pilot with 3 non-engineers ([#42](https://github.com/uiuc-cube-consulting/desktop-ai/issues/42)).
3. **Load real members and projects** ([#77](https://github.com/uiuc-cube-consulting/desktop-ai/issues/77), [#75](https://github.com/uiuc-cube-consulting/desktop-ai/issues/75)).
   - [ ] A private roster Sheet: name, Google sign-in email (lowercase), project, role. 1 PM and at most 2 SCs per project.
   - [ ] In the app as an exec, **Admin → People:** allow every email. **Projects & teams:** each project with its Drive folder link, then its PM, SCs and consultants by email (people who haven't signed in join automatically).
4. **Add Google test users** ([#78](https://github.com/uiuc-cube-consulting/desktop-ai/issues/78)). Google Cloud → Google Auth Platform → Audience → Test users: add every roster email (max 100 in Testing mode). Anyone missing sees "Access blocked". Remove people here when they leave, as well as deactivating them in Admin.
5. **Decide the GitHub plan** ([#82](https://github.com/uiuc-cube-consulting/desktop-ai/issues/82)). Branch protection on `main`, and `CODEOWNERS` review requests, need a paid plan for private repos. Options: apply for the free academic upgrade (education.github.com), pay for GitHub Team, or stay as is. If upgraded: require a PR with 1 approval and Code Owner review, require the CI checks, block force pushes.
6. **Code signing** ([#15](https://github.com/uiuc-cube-consulting/desktop-ai/issues/15), [`25-code-signing/SPEC.md`](../src/features/25-code-signing/SPEC.md)). Needs an exec decision on cost first: Apple Developer Program ($99/year) and a Windows certificate or Azure Trusted Signing. Then notarize macOS and sign Windows in `release.yml`, and remove the "Open Anyway" / SmartScreen steps from INSTALL.md.

## Bugs

Known bugs that aren't features. Fix one in a small PR (`fix/short-name`) and delete its entry here.

1. **The sidebar stops at 500 chats and misses teammates' new chats** ([#24](https://github.com/uiuc-cube-consulting/desktop-ai/issues/24)). `listVisibleChats()` (`src/features/01-chat/chatApi.ts`, `SIDEBAR_LIMIT = 500`) loads once, and only refreshes after your own actions.
   - Repro, part 1: as `c1.acme@cube.test`, open Acme. In a second window, as `c2.acme@cube.test`, start a chat in Acme. The first window doesn't show it until you create, rename or delete a chat yourself, or restart.
   - Repro, part 2: as `exec@cube.test`, with more than 500 chats in the database, the oldest are missing from the sidebar with no "Show more".
   - Fix: refresh on window focus (or Supabase Realtime on `chats` inserts), and load chats per project with "Show more".

## Worth doing eventually

Smaller things that were open as issues. None blocks members.

- **Content:** real-work prompt templates from PMs, added in a migration ([#73](https://github.com/uiuc-cube-consulting/desktop-ai/issues/73), [#74](https://github.com/uiuc-cube-consulting/desktop-ai/issues/74)), or in the app once the template editor ([#7](https://github.com/uiuc-cube-consulting/desktop-ai/issues/7)) exists. The launch announcement ([#72](https://github.com/uiuc-cube-consulting/desktop-ai/issues/72)). INSTALL.md screenshots, download links and a Help contact ([#40](https://github.com/uiuc-cube-consulting/desktop-ai/issues/40)).
- **Checks after launch:** the role test scripts ([#64](https://github.com/uiuc-cube-consulting/desktop-ai/issues/64)–[#66](https://github.com/uiuc-cube-consulting/desktop-ai/issues/66)), Drive file types ([#67](https://github.com/uiuc-cube-consulting/desktop-ai/issues/67)) with a fake test project ([#60](https://github.com/uiuc-cube-consulting/desktop-ai/issues/60)), an access-rules spot check in production ([#68](https://github.com/uiuc-cube-consulting/desktop-ai/issues/68)), performance on an 8 GB laptop ([#69](https://github.com/uiuc-cube-consulting/desktop-ai/issues/69)), and Actions minutes / Supabase usage ([#80](https://github.com/uiuc-cube-consulting/desktop-ai/issues/80)).
- **Small product follow-ups:** a short sign-in screen for returning users instead of the full setup ([#26](https://github.com/uiuc-cube-consulting/desktop-ai/issues/26)); a dark-mode toggle, keyboard shortcuts and motion ([#17](https://github.com/uiuc-cube-consulting/desktop-ai/issues/17)); an ask-and-cite GIF for the README ([#29](https://github.com/uiuc-cube-consulting/desktop-ai/issues/29)). If one grows into something bigger, propose it as a feature (see [CONTRIBUTING](../CONTRIBUTING.md)).
