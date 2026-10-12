## What & why

Closes #

<!-- One or two sentences. Link the SPEC.md if this is a feature. -->

## How to test

<!-- Steps a reviewer can follow, e.g. which seeded user to sign in as. -->

## Screenshots

<!--
Required if this PR changes anything visible. Fake/seeded data only.
Drag images into the table. Check a 1280×800 window; add dark mode if you touched colors.
Delete this section if the PR has no UI changes.
-->

| Before | After |
|---|---|
|  |  |

## Checklist

- [ ] `npm run typecheck && npm run lint && npm test` pass
- [ ] Tests added/updated (Vitest for TS logic; pgTAP for anything in `supabase/`)
- [ ] **RLS:** if I changed a policy, helper, grant or trigger, I added pgTAP tests for both allowed **and** denied cases, and `npm run test:db` passes
- [ ] Migrations are new files (no edits to merged migrations), and `npm run db:types` output is committed
- [ ] Nothing new leaves the laptop, or `docs/PRIVACY.md` is updated and a tech lead is tagged
- [ ] Feature folder docs (`README.md` / `SPEC.md` "What's left" / `INTEGRATION.md`) and `src/features/README.md` status updated
- [ ] No secrets, client data or real names (pre-commit secret check passes)
- [ ] **UI:** uses existing components and tokens ([UI guidelines](https://github.com/uiuc-cube-consulting/desktop-ai/blob/main/docs/UI_GUIDELINES.md)), has loading/empty/error states, and includes before/after screenshots
- [ ] Non-obvious choices recorded in `docs/DECISIONS.md`
