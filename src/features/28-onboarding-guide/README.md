# 28 · Onboarding tour

A 4-step dialog shown once after first setup: the AI runs locally, your team can read your chats, answers use the project's notes/chats/Drive, and check the sources (plus `/` templates). Skippable; re-open it from **Settings → Show the tour**. Completion is stored per laptop (`localStorage`, best effort).

```
28-onboarding-guide/
  OnboardingTour.tsx   the dialog and its copy
  tourState.ts         tourFlag (localStorage) + shouldShowTour (+ test)
```

**The copy must match [PRIVACY.md](../../../docs/PRIVACY.md) and [ACCESS_MODEL.md](../../../docs/ACCESS_MODEL.md).** If either changes, update `STEPS` in `OnboardingTour.tsx`.

**Integration:** `src/App.tsx` opens it when `shouldShowTour()` and passes `onShowTour` to `SettingsPage`.
**Test:** `npx vitest run src/features/28-onboarding-guide`.
