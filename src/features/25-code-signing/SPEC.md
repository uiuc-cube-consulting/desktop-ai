# 25 · macOS notarization & Windows code signing

> Status: **Not started** · Issue #15 · Labels: `type: chore`, `area: desktop`, `difficulty: medium`

## Problem
Members are non-technical; scary warnings will stop installs and train people to click through warnings.

## What to build
Sign and notarize macOS builds and sign Windows installers in the release workflow, so installs don't trigger "unidentified developer" / SmartScreen warnings.

## User story
As a new member, I want to install the app without bypassing security warnings.

## Acceptance criteria
- [ ] macOS: Apple Developer Program account (org or individual), Developer ID Application certificate, notarization via `APPLE_ID` / `APPLE_PASSWORD` (app-specific) / `APPLE_TEAM_ID` or an App Store Connect API key in GitHub secrets
- [ ] Windows: decide between an OV/EV certificate and Azure Trusted Signing; configure `bundle.windows` signing in a release-only config
- [ ] `release.yml` updated; secrets documented in docs/RELEASING.md
- [ ] Verify: fresh macOS machine opens without right-click → Open; Windows shows a publisher name

## Files you'll likely touch
- `.github/workflows/release.yml`
- `scripts/write-release-config.mjs`
- `docs/RELEASING.md`
- `README.md`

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
