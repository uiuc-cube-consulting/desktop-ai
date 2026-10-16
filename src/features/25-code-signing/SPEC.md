# 25 · macOS notarization & Windows code signing

> Status: **Partly built: ad-hoc macOS signing shipped (#58); notarization and Windows signing need an exec cost decision** · Issue #15 · Labels: `type: ops`, `area: release`, `needs decision`, `difficulty: medium`

## Problem
Members are non-technical; scary warnings will stop installs and train people to click through warnings.

## What to build
Sign and notarize macOS builds and sign Windows installers in the release workflow, so installs don't trigger "unidentified developer" / SmartScreen warnings.

## User story
As a new member, I want to install the app without bypassing security warnings.

## Acceptance criteria
**Already exists:**
- **Ad-hoc signing on macOS** (#58). Apple-chip Macs no longer call the downloaded app "damaged". People still have to click **Privacy & Security → Open Anyway** once.
- **The install guide** (`docs/INSTALL.md`) walks members through both warnings, so v1.0 ships unsigned.

**Left to build:**
- [ ] **Decision (execs):** Apple Developer account (org or individual), and a Windows option (OV/EV certificate or Azure Trusted Signing). Record it in `docs/DECISIONS.md`.
- [ ] **macOS:** a Developer ID Application certificate, and notarization in `release.yml` via `APPLE_ID` / `APPLE_PASSWORD` (app-specific) / `APPLE_TEAM_ID` or an App Store Connect API key. These go in GitHub secrets. Replace `signingIdentity: "-"` in a release-only config.
- [ ] **Windows:** configure `bundle.windows` signing in the release-only config
- [ ] `docs/RELEASING.md` (secrets) and `docs/INSTALL.md` updated: remove the warning steps that no longer appear
- [ ] **Verify:** a fresh Mac opens the downloaded app with no Privacy & Security step, and Windows shows CUBE's publisher name with no SmartScreen block

## Files you'll likely touch
`.github/workflows/release.yml`, `scripts/write-release-config.mjs`, `src-tauri/tauri.conf.json`, `docs/RELEASING.md`, `docs/INSTALL.md`, `src/features/25-code-signing/SPEC.md`

## Data model changes
None.

## Access-rule implications
None. Handle certificates as secrets only.

If you add or change any RLS policy, helper function or grant: add pgTAP tests in `supabase/tests/` covering both allowed and denied cases (CONTRIBUTING.md §6).

## Test expectations
A release from a test tag (`v0.0.0-signing-test`) on a fork or with a draft release.

Always: `npm run typecheck && npm run lint && npm test`, and `npm run test:db` if you touched `supabase/`.

## Gotchas
- Costs money (Apple $99/yr; Windows certs vary): needs exec approval
- Notarization can take minutes; tauri-action waits

## Read first
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- [docs/ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md) and [docs/DATA_MODEL.md](../../../docs/DATA_MODEL.md)
- [CONTRIBUTING.md](../../../CONTRIBUTING.md)
