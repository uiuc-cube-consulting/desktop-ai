import { describe, expect, it } from 'vitest';
import { describeError, describeSignInError, initials, relativeTime } from './format';

describe('relativeTime', () => {
  const now = new Date('2026-10-11T15:00:00');
  it('handles recent times', () => {
    expect(relativeTime('2026-10-11T14:59:30', now)).toBe('just now');
    expect(relativeTime('2026-10-11T14:40:00', now)).toBe('20 min ago');
    expect(relativeTime('2026-10-11T10:00:00', now)).toBe('5 h ago');
  });
  it('handles yesterday and older dates', () => {
    expect(relativeTime('2026-10-10T09:00:00', now)).toBe('Yesterday');
    expect(relativeTime('2026-09-01T09:00:00', now)).not.toMatch(/2026/);
    expect(relativeTime('2025-09-01T09:00:00', now)).toMatch(/2025/);
  });
});

describe('initials', () => {
  it('uses first and last name', () => expect(initials('Priya PM')).toBe('PP'));
  it('falls back to the email', () => expect(initials('pat@cube.test')).toBe('PA'));
  it('splits dotted emails', () => expect(initials('c1.acme@cube.test')).toBe('CA'));
});

describe('describeError', () => {
  it('blames Ollama when the health check says it is down', () => {
    expect(describeError('Failed to fetch', true).kind).toBe('ollama');
  });
  it('recognises Ollama errors by message', () => {
    expect(describeError('Chat failed: 500').kind).toBe('ollama');
  });
  it('treats a bare network failure as the database being unreachable', () => {
    expect(describeError('TypeError: Failed to fetch').kind).toBe('network');
  });
  it('recognises expired sessions', () => {
    expect(describeError('JWT expired').kind).toBe('auth');
  });
  it('passes other messages through', () => {
    const d = describeError('new row violates row-level security policy');
    expect(d.kind).toBe('other');
    expect(d.description).toContain('row-level security');
  });
});

describe('describeSignInError', () => {
  it.each(['Load failed', 'TypeError: Failed to fetch', 'NetworkError when attempting to fetch'])(
    'explains "%s" as the database being unreachable',
    (raw) => {
      const local = describeSignInError(raw, { local: true });
      expect(local.title).toBe('Can’t reach the local database');
      expect(local.description).toContain('supabase start');
      expect(describeSignInError(raw, { local: false }).title).toBe('Can’t reach CUBE’s database');
    },
  );
  it('explains wrong credentials, with the local fixes only for local', () => {
    const local = describeSignInError('Invalid login credentials', { local: true });
    expect(local.title).toBe('Wrong email or password');
    expect(local.description).toContain('Caps Lock');
    expect(local.description).toContain('supabase db reset');
    const hosted = describeSignInError('Invalid login credentials', { local: false });
    expect(hosted.description).not.toContain('supabase');
  });
  it('passes anything else through', () => {
    expect(
      describeSignInError('This Google account is not on the CUBE allowlist.', { local: false }),
    ).toEqual({
      title: 'Sign-in didn’t work',
      description: 'This Google account is not on the CUBE allowlist.',
    });
  });
});
