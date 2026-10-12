## What & why

Closes #

<!-- One or two sentences. Link the SPEC.md if this is a feature. -->

## How to test

<!-- Steps a reviewer can follow, e.g. which seeded user to sign in as. -->

## Screenshots

<!-- For UI changes. Fake data only. -->

## Checklist

- [ ] `npm run typecheck && npm run lint && npm test` pass
- [ ] Tests added/updated (Vitest for TS logic; pgTAP for anything in `supabase/`)
- [ ] **RLS:** if I changed a policy, helper, grant or trigger, I added pgTAP tests for both allowed **and** denied cases, and `npm run test:db` passes
- [ ] Migrations are new files (no edits to merged migrations), and `npm run db:types` output is committed
- [ ] Nothing new leaves the laptop, or `docs/PRIVACY.md` is updated and a tech lead is tagged
- [ ] Feature folder docs (`README.md` / `SPEC.md` "What's left" / `INTEGRATION.md`) and `src/features/README.md` status updated
- [ ] No secrets, client data or real names (pre-commit secret check passes)
- [ ] Non-obvious choices recorded in `docs/DECISIONS.md`
