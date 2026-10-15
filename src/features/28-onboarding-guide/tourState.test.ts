import { afterEach, describe, expect, it } from 'vitest';
import { shouldShowTour, tourFlag } from './tourState';

describe('shouldShowTour', () => {
  it('shows once, after sign-in, to people with access', () => {
    expect(shouldShowTour({ done: false, signedIn: true, hasAccess: true })).toBe(true);
    expect(shouldShowTour({ done: true, signedIn: true, hasAccess: true })).toBe(false);
    expect(shouldShowTour({ done: false, signedIn: false, hasAccess: true })).toBe(false);
    expect(shouldShowTour({ done: false, signedIn: true, hasAccess: false })).toBe(false);
  });
});

describe('tourFlag', () => {
  const store = new Map<string, string>();
  globalThis.localStorage ??= {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as Storage;
  afterEach(() => tourFlag.set(false));

  it('remembers completion and can be reset (Settings → Show the tour)', () => {
    expect(tourFlag.get()).toBe(false);
    tourFlag.set(true);
    expect(tourFlag.get()).toBe(true);
    tourFlag.set(false);
    expect(tourFlag.get()).toBe(false);
  });
});
