# Contributing

Thanks for helping build CUBE Desktop AI. This page covers how work gets picked up, reviewed and merged.

## 1. Pick an issue

1. Browse [open issues](https://github.com/uiuc-cube-consulting/desktop-ai/issues). New here? Filter by `good first issue`.
2. Every feature issue links to a `SPEC.md` in `src/features/<nn>-<name>/`. Read it first. It lists acceptance criteria, files you'll touch, and gotchas.
3. Comment "I'll take this", then assign yourself. One person per issue. Ask in the issue if anything in the spec is unclear.
4. Issues labelled `needs decision` are blocked on an exec decision. Don't start coding them until the decision is written into the issue.

## 2. Branch

```
feat/123-short-name      new feature (123 = issue number)
fix/123-short-name       bug fix
docs/123-short-name      docs only
chore/123-short-name     tooling, deps, CI
```

Branch from `main`. Keep branches short-lived. Rebase on `main` before opening the PR.

## 3. Commit style

[Conventional Commits](https://www.conventionalcommits.org), short and imperative:

```
feat(chat): add sidebar search (#130)
fix(rls): stop consultants reading archived notes (#141)
docs: explain Drive folder IDs in SETUP
```

Scopes: `chat`, `rag`, `drive`, `notes`, `templates`, `setup`, `supabase`, `rls`, `desktop`, `ui`, `ci`.

## 4. Run the checks

```bash
npm run typecheck
npm run lint            # ESLint + Prettier (npm run format fixes formatting)
npm test                # Vitest, no network needed
npm run test:db         # pgTAP RLS tests (needs `supabase start`)
npm run check:secrets   # also runs automatically before every commit
```

CI runs all of these on every PR, plus `cargo clippy` and a check that `src/lib/database.types.ts` matches the migrations.

## 5. Open a PR

Fill in the PR template. The checklist:

- [ ] Linked the issue (`Closes #123`)
- [ ] Tests added or updated (Vitest for TS logic; pgTAP for anything touching the database)
- [ ] `npm run typecheck && npm run lint && npm test` pass locally
- [ ] Migrations are **new files** (never edit a migration that's already on `main`), and types are regenerated
- [ ] Feature folder docs updated (`README.md`, `SPEC.md` "What's left", `INTEGRATION.md`)
- [ ] `src/features/README.md` status updated
- [ ] Screenshots for UI changes
- [ ] No secrets, no client data, no real names in seed/test data

## 6. The rules that matter most

**Never weaken RLS without a test.** Row-Level Security is the only thing between a consultant and another client's data: the app ships with the public anon key. Any change to `supabase/migrations/*` that adds or changes a policy, helper function, or grant must come with a pgTAP test in `supabase/tests/` that proves both what's **allowed** and what's **denied**. Reviewers will block PRs that don't.

Also:

- **Client data never goes to a hosted AI service.** No OpenAI/Anthropic/etc. API calls, no "just for testing". Model calls go to Ollama on `localhost`.
- **Drive file contents never go to Supabase.** Only chats and manual notes are stored or embedded there. See [docs/PRIVACY.md](docs/PRIVACY.md).
- **Never commit or bundle the service-role key.**
- Product rules (who can do what) live in the database. The UI may hide buttons, but the database must enforce the rule.
- Record non-obvious choices in [docs/DECISIONS.md](docs/DECISIONS.md).

## 7. Review

- Every PR needs **one approving review** from a code owner (see [.github/CODEOWNERS](.github/CODEOWNERS)).
- Anything under `supabase/migrations/`, `supabase/tests/` or `src-tauri/capabilities/`, plus anything that changes what leaves the laptop, needs review from a **tech lead** as well.
- Reviewers aim to respond within 2 days. Ping in the issue if it's been longer.
- Squash-merge. The PR title becomes the commit message, so make it a good Conventional Commit.

## 8. Code layout conventions

- Each feature lives in `src/features/<nn>-<name>/` with `README.md`, `SPEC.md` and `INTEGRATION.md`.
- Shared code goes in `src/lib/`. Don't import one feature's internals from another unless `INTEGRATION.md` says so.
- Keep pure logic (parsing, scoring, formatting) in plain `.ts` files with tests. Keep React components thin.
- Inject `fetch` / clients into anything that talks to the network so it can be tested offline (see `src/test/fakes.ts`).
