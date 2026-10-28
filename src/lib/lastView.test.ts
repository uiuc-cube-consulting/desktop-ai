import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lastView, parseSavedView } from './lastView';

const saved = (userId: string, view: unknown) => JSON.stringify({ userId, view });

describe('parseSavedView', () => {
  it('reads back each kind of page', () => {
    expect(parseSavedView(saved('u1', { kind: 'chat', chatId: 'c1' }), 'u1')).toEqual({
      kind: 'chat',
      chatId: 'c1',
    });
    expect(
      parseSavedView(saved('u1', { kind: 'project', projectId: 'p1', tab: 'info' }), 'u1'),
    ).toEqual({ kind: 'project', projectId: 'p1', tab: 'info' });
    expect(parseSavedView(saved('u1', { kind: 'settings' }), 'u1')).toEqual({ kind: 'settings' });
    expect(parseSavedView(saved('u1', { kind: 'admin', tab: 'people' }), 'u1')).toEqual({
      kind: 'admin',
      tab: 'people',
    });
  });

  it("ignores another user's page", () => {
    expect(parseSavedView(saved('u2', { kind: 'chat', chatId: 'c1' }), 'u1')).toBeNull();
  });

  it('ignores missing, corrupt or unknown values', () => {
    expect(parseSavedView(null, 'u1')).toBeNull();
    expect(parseSavedView('{not json', 'u1')).toBeNull();
    expect(parseSavedView(saved('u1', { kind: 'chat' }), 'u1')).toBeNull();
    expect(parseSavedView(saved('u1', { kind: 'project', projectId: 'p1', tab: 'x' }), 'u1')).toBe(
      null,
    );
    expect(parseSavedView(saved('u1', { kind: 'admin', tab: 'x' }), 'u1')).toBeNull();
    expect(parseSavedView(saved('u1', { kind: 'draft' }), 'u1')).toBeNull();
  });
});

describe('lastView', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });
  afterEach(() => {
    store.clear();
    vi.unstubAllGlobals();
  });

  it('round-trips and clears', () => {
    lastView.set('u1', { kind: 'project', projectId: 'p1', tab: 'chats' });
    expect(lastView.get('u1')).toEqual({ kind: 'project', projectId: 'p1', tab: 'chats' });
    lastView.set('u1', null);
    expect(lastView.get('u1')).toBeNull();
  });

  it('returns null when storage throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(lastView.get('u1')).toBeNull();
  });
});
