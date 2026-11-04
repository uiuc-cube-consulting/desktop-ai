// @vitest-environment jsdom
// Regression test for #88: switching away from the app and back dropped you on Home.
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Listener = (event: AuthChangeEvent, s: Session | null) => void;

const fake = vi.hoisted(() => ({
  listeners: [] as ((event: string, s: unknown) => void)[],
  session: null as unknown,
  queries: 0,
}));

vi.mock('./supabase', () => {
  // Resolves every query to an empty result. Counts queries so the test can tell a reload.
  const query = () => {
    fake.queries++;
    const result = Promise.resolve({ data: [], error: null });
    const builder: Record<string, unknown> = {
      then: result.then.bind(result),
      maybeSingle: () => Promise.resolve({ data: profile, error: null }),
    };
    for (const m of ['select', 'eq', 'order']) builder[m] = () => builder;
    return builder;
  };
  return {
    supabase: {
      from: query,
      auth: {
        getSession: () => Promise.resolve({ data: { session: fake.session } }),
        onAuthStateChange: (cb: Listener) => {
          fake.listeners.push(cb as (event: string, s: unknown) => void);
          return { data: { subscription: { unsubscribe: () => undefined } } };
        },
        signOut: () => Promise.resolve({ error: null }),
      },
    },
  };
});
vi.mock('./auth/google', () => ({ driveTokens: { clear: () => Promise.resolve() } }));

const profile = { id: 'user-1', active: true, is_exec: false };

import { authEventAction, SessionProvider, useSession } from './session';

function sessionFor(userId: string, token: string): Session {
  return { access_token: token, user: { id: userId } } as unknown as Session;
}

function emit(event: AuthChangeEvent, s: Session | null) {
  act(() => fake.listeners.forEach((l) => l(event, s)));
}

// Mirrors auth-js: GoTrueClient._onVisibilityChanged re-emits SIGNED_IN with the stored
// session whenever the window goes from hidden to visible.
function switchAwayAndBack() {
  const setVisibility = (v: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    });
  };
  setVisibility('hidden');
  act(() => {
    window.dispatchEvent(new Event('blur'));
  });
  setVisibility('visible');
  act(() => {
    window.dispatchEvent(new Event('focus'));
  });
  emit('SIGNED_IN', fake.session as Session);
}

let loaderShown = 0;

/** Stand-in for Main: owns the current view and unsent text, like the real one. */
function Page() {
  const [view, setView] = useState('home');
  return (
    <div>
      <p>view: {view}</p>
      <button onClick={() => setView('chat abc')}>open chat</button>
      <textarea aria-label="Message" defaultValue="" />
    </div>
  );
}

/** The same loading gate as Shell in App.tsx: the loader replaces (unmounts) the page. */
function Gate() {
  const s = useSession();
  if (s.loading) {
    loaderShown++;
    return <p>Loading your projects…</p>;
  }
  return <Page />;
}

async function signInAndOpenChat() {
  fake.session = sessionFor('user-1', 'token-1');
  render(
    <SessionProvider>
      <Gate />
    </SessionProvider>,
  );
  await screen.findByText('view: home');
  fireEvent.click(screen.getByText('open chat'));
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'half-typed question' } });
  loaderShown = 0;
  fake.queries = 0;
}

describe('SessionProvider keeps you where you were (#88)', () => {
  beforeEach(() => {
    fake.listeners = [];
    fake.queries = 0;
    loaderShown = 0;
  });
  afterEach(cleanup);

  it('survives switching away, a repeat SIGNED_IN and a token refresh', async () => {
    await signInAndOpenChat();

    switchAwayAndBack();
    emit('TOKEN_REFRESHED', sessionFor('user-1', 'token-2'));
    switchAwayAndBack();

    expect(screen.getByText('view: chat abc')).toBeTruthy();
    expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe(
      'half-typed question',
    );
    expect(loaderShown).toBe(0);
    expect(fake.queries).toBe(0);
  });

  it('still does a full reload when a different user signs in', async () => {
    await signInAndOpenChat();

    fake.session = sessionFor('user-2', 'token-3');
    emit('SIGNED_IN', fake.session as Session);

    expect(loaderShown).toBeGreaterThan(0);
    expect(fake.queries).toBeGreaterThan(0);
    await screen.findByText('view: home');
  });
});

describe('authEventAction', () => {
  const s1 = sessionFor('user-1', 't');
  const s2 = sessionFor('user-2', 't');

  it('only treats a change of user as a sign-in', () => {
    expect(authEventAction('SIGNED_IN', null, s1)).toBe('reload');
    expect(authEventAction('SIGNED_IN', 'user-1', s1)).toBe('update');
    expect(authEventAction('SIGNED_IN', 'user-1', s2)).toBe('reload');
  });

  it('updates the token without reloading', () => {
    expect(authEventAction('TOKEN_REFRESHED', 'user-1', s1)).toBe('update');
  });

  it('reloads profile changes quietly and sign-outs fully', () => {
    expect(authEventAction('USER_UPDATED', 'user-1', s1)).toBe('background-reload');
    expect(authEventAction('SIGNED_OUT', 'user-1', null)).toBe('reload');
    expect(authEventAction('INITIAL_SESSION', null, s1)).toBe('ignore');
  });
});
