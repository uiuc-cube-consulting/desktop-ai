// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnswerFeedback } from './AnswerFeedback';
import { FeedbackError } from './feedbackApi';
import type { Feedback } from './feedbackModel';
import type { FeedbackApi } from './useMessageFeedback';

afterEach(cleanup);

// The repo does not use jest-dom, so assertions read plain DOM properties.
const pressed = (el: HTMLElement) => el.getAttribute('aria-pressed');
const isDisabled = (el: HTMLElement) => (el as HTMLButtonElement).disabled;

const ME = 'a0000000-0000-0000-0000-000000000013';
const MSG = 'f0000000-0000-0000-0000-000000000001';

const good = () => screen.getByRole('button', { name: 'Good answer' });
const bad = () => screen.getByRole('button', { name: 'Bad answer' });

function fakeApi(stored: Map<string, Feedback> = new Map()) {
  return {
    list: vi.fn(async () => stored),
    set: vi.fn(async () => {}),
    clear: vi.fn(async () => {}),
  } satisfies FeedbackApi;
}

/** Render, and wait until my existing rating has loaded and the thumbs are usable. */
async function renderFeedback(api = fakeApi(), children?: React.ReactNode) {
  render(
    <AnswerFeedback api={api} userId={ME} messageId={MSG}>
      {children}
    </AnswerFeedback>,
  );
  await waitFor(() => expect(isDisabled(good())).toBe(false));
  return api;
}

describe('AnswerFeedback (the buttons wired to the database calls)', () => {
  it('shows the rating I already gave', async () => {
    await renderFeedback(fakeApi(new Map([[MSG, { rating: -1, comment: null }]])));
    expect(pressed(bad())).toBe('true');
  });

  it('rating saves it and lights the thumb', async () => {
    const api = await renderFeedback();
    fireEvent.click(good());
    await waitFor(() =>
      expect(api.set).toHaveBeenCalledWith(ME, MSG, { rating: 1, comment: null }),
    );
    expect(pressed(good())).toBe('true');
  });

  it('clicking the selected thumb removes the rating', async () => {
    const api = await renderFeedback(fakeApi(new Map([[MSG, { rating: 1, comment: null }]])));
    fireEvent.click(good());
    await waitFor(() => expect(api.clear).toHaveBeenCalledWith(ME, MSG));
    await waitFor(() => expect(pressed(good())).toBe('false'));
  });

  it('thumbs-down, then a comment, saves both', async () => {
    const api = await renderFeedback();
    fireEvent.click(bad());
    fireEvent.click(await screen.findByRole('button', { name: 'Add a comment (optional)' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'wrong tier names' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api.set).toHaveBeenLastCalledWith(ME, MSG, {
        rating: -1,
        comment: 'wrong tier names',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    expect(screen.getByText('wrong tier names')).toBeTruthy();
  });

  it('a failed save snaps the thumb back, explains, and Try again works', async () => {
    const api = fakeApi();
    api.set.mockRejectedValueOnce(new FeedbackError('failed', 'Failed to fetch'));
    await renderFeedback(api);

    fireEvent.click(good());
    expect((await screen.findByRole('alert')).textContent).toContain('Couldn’t save your rating');
    expect(pressed(good())).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(pressed(good())).toBe('true'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(api.set).toHaveBeenCalledTimes(2);
  });

  it('losing access locks the thumbs with an explanation', async () => {
    const api = fakeApi();
    api.set.mockRejectedValueOnce(new FeedbackError('denied', 'rls'));
    await renderFeedback(api);
    fireEvent.click(good());
    expect(await screen.findByText('You can no longer rate this answer.')).toBeTruthy();
    expect(isDisabled(good())).toBe(true);
  });

  it('shows the owner extras (e.g. Regenerate) next to the thumbs', async () => {
    await renderFeedback(fakeApi(), <button>Regenerate</button>);
    expect(screen.getByRole('button', { name: 'Regenerate' })).toBeTruthy();
    expect(good()).toBeTruthy();
  });

  it('without extras (a teammate viewing) there are only the thumbs', async () => {
    await renderFeedback();
    expect(screen.queryByRole('button', { name: 'Regenerate' })).toBeNull();
    expect(good()).toBeTruthy();
    expect(bad()).toBeTruthy();
  });
});
