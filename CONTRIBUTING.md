# Contributing

Thanks for helping build CUBE Desktop AI. This page covers how work gets picked up, reviewed and merged.

We work on **features**: each open issue is one feature, written with what it is, why it matters, acceptance criteria and a link to its `SPEC.md`. Small bugs and chores don't get their own issues; fix them in a PR, or note them in [docs/MAINTAINER_TODO.md](docs/MAINTAINER_TODO.md) if they're ops work for a maintainer.

## 1. Pick up a feature

1. **Open the board:** [Desktop AI project board](https://github.com/orgs/uiuc-cube-consulting/projects/1). It only shows feature issues, in four columns: **To do**, **In progress**, **In review**, **Done**.
2. **Pick a card in To do.** The `difficulty: easy / medium / hard` label tells you the size. New here? Start with the **Good first features** view: small, well-specified features labelled `good first feature`. Read the issue and its `SPEC.md` (in `src/features/<nn>-<name>/`): it has the acceptance criteria, the files you'll touch and the gotchas.
3. **Comment "I'll take this"** on the issue. A maintainer assigns you (or assign yourself). One person per feature; if it's taken, ask the assignee whether they want help.
4. **Move the card to In progress** when you start. Nothing moves it for you.
5. **Open a PR** whose description says **`Closes #N`**, and move the card to **In review**. Big features can land in several PRs: use `Part of #N` until the last one.
6. **Merging closes the issue** and the card moves to **Done** on its own.

Issues labelled `needs decision` are waiting on an exec. Don't start coding until the decision is written into the issue.

**Questions?** Ask in the issue, so the answer helps the next person.

## Propose a new feature

- **Open a feature idea:** New issue → **💡 Feature idea**. Say what the problem is, who it helps and give one concrete example. Rough is fine. You can also add yours to the pinned **💡 Feature ideas: drop yours here** issue.
- Or **DM Ayaan** (@recalculator) if you're not sure it's worth an issue yet.

Ideas get the `idea` label and show in the board's **Ideas** view. React with 👍 on the ones you'd use. When an idea is accepted, a maintainer writes its `SPEC.md`, swaps `idea` for `type: feature` plus area and difficulty labels, adds it to the **Features** milestone, and it appears in **To do**.

## Feature folders

Each feature lives in `src/features/<nn>-<name>/`, numbered in the order it was planned, with three docs:

| File | What it holds |
|---|---|
| `SPEC.md` | Written before the code: the goal, user stories, acceptance criteria, files to touch, gotchas, and a **What's left** list kept current as work lands. |
| `README.md` | Written with the code: what the feature does today and how to use or test it. |
| `INTEGRATION.md` | What this feature exports, what it imports from other features or `src/lib`, and which files outside its folder it changes. |

[`src/features/README.md`](src/features/README.md) is the roadmap: every feature, its owner and status. Update your row when you pick up or finish a feature.

Never paste client material, real client names, or screenshots of client documents into issues or PRs.

---

## 2. Branch

```
feat/123-short-name      feature work (123 = the feature issue)
fix/short-name           bug fix (add the issue number if there is one)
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
npm run test:e2e        # Playwright layout checks (first run: npx playwright install webkit chromium)
npm run check:secrets   # also runs automatically before every commit
```

CI runs all of these on every PR, plus `cargo clippy`, a Windows build, and a check that `src/lib/database.types.ts` matches the migrations.

## 5. Open a PR

Fill in the PR template. The checklist:

- [ ] Linked the feature issue (`Closes #N`, or `Part of #N` for one of several PRs)
- [ ] `npm run typecheck && npm run lint && npm test` pass locally, and `npm run test:db` if you touched `supabase/`
- [ ] Tests added or updated: Vitest for TS logic; pgTAP for anything touching the database, proving what's **allowed and denied**
- [ ] Migrations are **new files** (never edit a migration that's already on `main`), and `npm run db:types` output is committed
- [ ] Nothing new leaves the laptop, or [docs/PRIVACY.md](docs/PRIVACY.md) is updated and a tech lead is tagged
- [ ] Feature folder docs updated (`SPEC.md` "What's left", `README.md`, `INTEGRATION.md`) and your row in `src/features/README.md`
- [ ] **UI changes:** built from existing components and tokens, loading/empty/error states, long text checked (see [docs/UI_GUIDELINES.md](docs/UI_GUIDELINES.md#long-content)), before/after screenshots at 1280×800
- [ ] No secrets, no client data, no real names in seed/test data
- [ ] Non-obvious choices recorded in [docs/DECISIONS.md](docs/DECISIONS.md)

## 6. The rules that matter most

**Never weaken RLS without a test.** Row-Level Security is the only thing between a consultant and another client's data: the app ships with the public anon key. Any change to `supabase/migrations/*` that adds or changes a policy, helper function, or grant must come with a pgTAP test in `supabase/tests/` that proves both what's **allowed** and what's **denied**. Reviewers will block PRs that don't.

Also:

- **Client data never goes to a hosted AI service.** No OpenAI/Anthropic/etc. API calls, no "just for testing". Model calls go to Ollama on `localhost`.
- **Drive file contents never go to Supabase.** Only chats and manual notes are stored or embedded there. See [docs/PRIVACY.md](docs/PRIVACY.md).
- **Never commit or bundle the service-role key.**
- Product rules (who can do what) live in the database. The UI may hide buttons, but the database must enforce the rule.
- Record non-obvious choices in [docs/DECISIONS.md](docs/DECISIONS.md).

### UI changes

Read [docs/UI_GUIDELINES.md](docs/UI_GUIDELINES.md) (five minutes) and open the **UI gallery** (`npm run dev`, then http://localhost:1420/dev/ui) before building a screen.

- **Use the existing pieces.** Build from `src/components/ui/*` (shadcn/Radix primitives) and `src/components/*` (`StatusPill`, `RoleBadge`, `ProjectScopeHeader`, `SourceCard`, `EmptyState`, `ErrorState`, `ReadOnlyBanner`, `PageHeader`, …). If you really need a new shared component, add it to `src/components/` **and** to the gallery (`src/dev/UiGallery.tsx`) in the same PR.
- **Tokens only.** No hex values, `rgb()`, or Tailwind palette classes like `text-gray-500`. `npm run lint` (and CI) fails on them outside `src/styles/tokens.css`.
- **One gold button per screen.** Gold is for the main action; purple is for links and citations.
- **Every data view has loading, empty and error states**, plus a read-only state if some users can't edit.
- **Screenshots are required.** PRs that change UI must include before/after screenshots in the PR description. Use seeded fake data and check a 1280×800 window.

## 7. Review

- Every PR needs **one approving review** from a code owner (see [.github/CODEOWNERS](.github/CODEOWNERS)).
- Anything under `supabase/migrations/`, `supabase/tests/` or `src-tauri/capabilities/`, plus anything that changes what leaves the laptop, needs review from a **tech lead** as well.
- Reviewers aim to respond within 2 days. Ping in the issue if it's been longer.
- Squash-merge. The PR title becomes the commit message, so make it a good Conventional Commit.

## 8. Code layout conventions

- Each feature lives in `src/features/<nn>-<name>/` (see **Feature folders** above).
- Shared code goes in `src/lib/`. Don't import one feature's internals from another unless `INTEGRATION.md` says so.
- Keep pure logic (parsing, scoring, formatting) in plain `.ts` files with tests. Keep React components thin.
- Inject `fetch` / clients into anything that talks to the network so it can be tested offline (see `src/test/fakes.ts`).
