// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FeedbackError } from './feedbackApi';
import type { Feedback } from './feedbackModel';
import { useMessageFeedback, type FeedbackApi } from './useMessageFeedback';

afterEach(cleanup);

const ME = 'a0000000-0000-0000-0000-000000000013';
const MSG = 'f0000000-0000-0000-0000-000000000001';
const MSG2 = 'f0000000-0000-0000-0000-000000000002';
const up: Feedback = { rating: 1, comment: null };
const down = (comment: string | null = null): Feedback => ({ rating: -1, comment });

/** A promise we resolve or reject by hand, so a test can look at the screen state *while* a save is in flight. */
function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** A fake API. By default everything succeeds immediately and nothing is rated yet. */
function fakeApi(stored: Map<string, Feedback> = new Map()) {
  return {
    list: vi.fn(async () => stored),
    set: vi.fn(async () => {}),
    clear: vi.fn(async () => {}),
  } satisfies FeedbackApi;
}

type Api = ReturnType<typeof fakeApi>;

async function setup(api: Api = fakeApi(), messageId: string | null = MSG) {
  const hook = renderHook(
    (props: { messageId: string | null }) =>
      useMessageFeedback({ api, userId: ME, messageId: props.messageId }),
    { initialProps: { messageId } },
  );
  if (messageId) await waitFor(() => expect(hook.result.current.status).toBe('ready'));
  return { api, ...hook };
}

describe('loading', () => {
  it('does nothing while there is no answer to rate', async () => {
    const { api, result } = await setup(fakeApi(), null);
    expect(result.current.status).toBe('idle');
    expect(api.list).not.toHaveBeenCalled();
  });

  it('starts as loading, then shows my existing rating', async () => {
    const api = fakeApi(new Map([[MSG, down('wrong tier names')]]));
    const { result } = renderHook(() => useMessageFeedback({ api, userId: ME, messageId: MSG }));
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.feedback).toEqual(down('wrong tier names'));
    expect(api.list).toHaveBeenCalledWith(ME, [MSG]);
  });

  it('shows no rating when I have not rated this answer', async () => {
    const { result } = await setup();
    expect(result.current.feedback).toBeNull();
  });

  it('does not reload just because the caller passes a new api object each render', async () => {
    const api = fakeApi();
    const { rerender } = await setup(api);
    rerender({ messageId: MSG });
    rerender({ messageId: MSG });
    expect(api.list).toHaveBeenCalledTimes(1);
  });

  it('reports a failed load, ignores clicks, and recovers on retry', async () => {
    const api = fakeApi();
    api.list.mockRejectedValueOnce(new FeedbackError('failed', 'offline'));
    const { result } = renderHook(() => useMessageFeedback({ api, userId: ME, messageId: MSG }));
    await waitFor(() => expect(result.current.status).toBe('load-failed'));

    await act(() => result.current.rate(1));
    expect(api.set).not.toHaveBeenCalled(); // we do not know the current state, so we do not guess

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(api.list).toHaveBeenCalledTimes(2);
  });
});

describe('rating', () => {
  it('lights the thumb up straight away, before the database has answered', async () => {
    const api = fakeApi();
    const save = deferred();
    api.set.mockReturnValueOnce(save.promise);
    const { result } = await setup(api);

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.rate(1);
    });
    expect(result.current.feedback).toEqual(up); // optimistic
    expect(result.current.saving).toBe(true);

    await act(async () => {
      save.resolve();
      await pending;
    });
    expect(result.current.saving).toBe(false);
    expect(result.current.feedback).toEqual(up);
    expect(api.set).toHaveBeenCalledWith(ME, MSG, up);
  });

  it('clicking the selected thumb deletes the rating', async () => {
    const { api, result } = await setup(fakeApi(new Map([[MSG, up]])));
    await act(() => result.current.rate(1));
    expect(api.clear).toHaveBeenCalledWith(ME, MSG);
    expect(api.set).not.toHaveBeenCalled();
    expect(result.current.feedback).toBeNull();
  });

  it('flipping to thumbs-up saves it without the old comment', async () => {
    const { api, result } = await setup(fakeApi(new Map([[MSG, down('wrong tier names')]])));
    await act(() => result.current.rate(1));
    expect(api.set).toHaveBeenCalledWith(ME, MSG, up);
    expect(result.current.feedback).toEqual(up);
  });

  it('ignores clicks while a save is in flight', async () => {
    const api = fakeApi();
    const save = deferred();
    api.set.mockReturnValueOnce(save.promise);
    const { result } = await setup(api);

    let first!: Promise<void>;
    act(() => {
      first = result.current.rate(1);
    });
    await act(() => result.current.rate(-1)); // second click while the first is pending
    expect(api.set).toHaveBeenCalledTimes(1);
    expect(result.current.feedback).toEqual(up);

    await act(async () => {
      save.resolve();
      await first;
    });
  });

  it('survives flipping back and forth: the last click is what ends up saved', async () => {
    const { api, result } = await setup();
    for (const rating of [1, -1, 1, -1] as const) {
      await act(() => result.current.rate(rating));
    }
    expect(
      api.set.mock.calls.map((c) => (c as unknown as [string, string, Feedback])[2].rating),
    ).toEqual([1, -1, 1, -1]);
    expect(result.current.feedback).toEqual(down());
  });

  it('click, remove, click again works (nothing is stuck after removing)', async () => {
    const { api, result } = await setup();
    await act(() => result.current.rate(1));
    await act(() => result.current.rate(1)); // remove
    await act(() => result.current.rate(-1));
    expect(api.set).toHaveBeenCalledTimes(2);
    expect(api.clear).toHaveBeenCalledTimes(1);
    expect(result.current.feedback).toEqual(down());
  });
});

describe('when saving fails', () => {
  it('rolls back to what was really saved and offers a retry', async () => {
    const api = fakeApi(new Map([[MSG, up]]));
    api.clear.mockRejectedValueOnce(new FeedbackError('failed', 'Failed to fetch'));
    const { result } = await setup(api);

    await act(() => result.current.rate(1)); // try to remove the thumbs-up; the save fails
    expect(result.current.feedback).toEqual(up); // snapped back
    expect(result.current.saving).toBe(false);
    expect(result.current.saveError?.kind).toBe('failed');
    expect(result.current.locked).toBe(false);
  });

  it('retry repeats the same action and clears the error on success', async () => {
    const api = fakeApi();
    api.set.mockRejectedValueOnce(new FeedbackError('failed', 'Failed to fetch'));
    const { result } = await setup(api);

    await act(() => result.current.rate(-1));
    expect(result.current.feedback).toBeNull(); // rolled back to unrated
    expect(result.current.saveError).not.toBeNull();

    await act(async () => result.current.retry());
    await waitFor(() => expect(result.current.saving).toBe(false));
    expect(api.set).toHaveBeenCalledTimes(2);
    expect(api.set).toHaveBeenLastCalledWith(ME, MSG, down());
    expect(result.current.feedback).toEqual(down());
    expect(result.current.saveError).toBeNull();
  });

  it('a new click after a failure clears the old error', async () => {
    const api = fakeApi();
    api.set.mockRejectedValueOnce(new FeedbackError('failed', 'Failed to fetch'));
    const { result } = await setup(api);
    await act(() => result.current.rate(1));
    expect(result.current.saveError).not.toBeNull();
    await act(() => result.current.rate(-1));
    expect(result.current.saveError).toBeNull();
    expect(result.current.feedback).toEqual(down());
  });

  it('"denied" rolls back, locks the buttons, and stops accepting clicks', async () => {
    const api = fakeApi();
    api.set.mockRejectedValueOnce(new FeedbackError('denied', 'row-level security'));
    const { result } = await setup(api);

    await act(() => result.current.rate(1));
    expect(result.current.feedback).toBeNull();
    expect(result.current.saveError?.kind).toBe('denied');
    expect(result.current.locked).toBe(true);

    await act(() => result.current.rate(-1));
    expect(api.set).toHaveBeenCalledTimes(1); // no second attempt
  });
});

describe('comments', () => {
  it('saves a trimmed comment on a thumbs-down and reports success', async () => {
    const { api, result } = await setup(fakeApi(new Map([[MSG, down()]])));
    let ok = false;
    await act(async () => {
      ok = await result.current.saveComment('  wrong tier names  ');
    });
    expect(ok).toBe(true);
    expect(api.set).toHaveBeenCalledWith(ME, MSG, down('wrong tier names'));
    expect(result.current.feedback).toEqual(down('wrong tier names'));
  });

  it('an empty comment removes the comment but keeps the thumbs-down', async () => {
    const { api, result } = await setup(fakeApi(new Map([[MSG, down('old')]])));
    await act(() => result.current.saveComment('   '));
    expect(api.set).toHaveBeenCalledWith(ME, MSG, down());
  });

  it('refuses a comment on a thumbs-up or an unrated answer without calling the database', async () => {
    const { api, result } = await setup(fakeApi(new Map([[MSG, up]])));
    let ok = true;
    await act(async () => {
      ok = await result.current.saveComment('great');
    });
    expect(ok).toBe(false);
    expect(api.set).not.toHaveBeenCalled();
  });

  it('a failed comment save reports failure, rolls the comment back, and keeps the rating', async () => {
    const api = fakeApi(new Map([[MSG, down('old comment')]]));
    api.set.mockRejectedValueOnce(new FeedbackError('failed', 'Failed to fetch'));
    const { result } = await setup(api);

    let ok = true;
    await act(async () => {
      ok = await result.current.saveComment('new comment');
    });
    expect(ok).toBe(false); // so the screen keeps the editor open with the draft
    expect(result.current.feedback).toEqual(down('old comment'));
    expect(result.current.saveError?.kind).toBe('failed');
  });
});

describe('leaving the answer', () => {
  it('ignores a late load for an answer I have already navigated away from', async () => {
    const api = fakeApi();
    const slow = deferred<Map<string, Feedback>>();
    api.list.mockReturnValueOnce(slow.promise);
    api.list.mockResolvedValueOnce(new Map([[MSG2, up]]));
    const { result, rerender } = renderHook(
      (props: { messageId: string }) =>
        useMessageFeedback({ api, userId: ME, messageId: props.messageId }),
      { initialProps: { messageId: MSG } },
    );

    rerender({ messageId: MSG2 });
    await waitFor(() => expect(result.current.feedback).toEqual(up));

    await act(async () => slow.resolve(new Map([[MSG, down('stale')]])));
    expect(result.current.feedback).toEqual(up); // the late answer for MSG did not overwrite MSG2
  });

  it('a save that finishes after I moved to another answer does not corrupt the new answer', async () => {
    const api = fakeApi();
    const slowSave = deferred();
    api.set.mockReturnValueOnce(slowSave.promise);
    const { result, rerender } = await setup(api);

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.rate(1); // 👍 on MSG, still saving...
    });
    rerender({ messageId: MSG2 }); // ...and I move on to another answer
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.feedback).toBeNull();

    await act(async () => {
      slowSave.resolve(); // the old save finally finishes
      await pending;
    });

    // MSG2 must still be treated as unrated: a 👍 here SAVES a rating, it does not remove one.
    await act(() => result.current.rate(1));
    expect(api.clear).not.toHaveBeenCalled();
    expect(api.set).toHaveBeenLastCalledWith(ME, MSG2, up);
    expect(result.current.feedback).toEqual(up);
  });

  it('a save that fails after I moved to another answer does not show its error on the new one', async () => {
    const api = fakeApi();
    const slowSave = deferred();
    api.set.mockReturnValueOnce(slowSave.promise);
    const { result, rerender } = await setup(api);

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.rate(1);
    });
    rerender({ messageId: MSG2 });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    await act(async () => {
      slowSave.reject(new FeedbackError('denied', 'no'));
      await pending;
    });
    expect(result.current.saveError).toBeNull();
    expect(result.current.locked).toBe(false);
  });

  it('finishing a save after the screen has gone away does not throw', async () => {
    const api = fakeApi();
    const save = deferred();
    api.set.mockReturnValueOnce(save.promise);
    const { result, unmount } = await setup(api);

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.rate(1);
    });
    unmount();
    await act(async () => {
      save.resolve();
      await expect(pending).resolves.toBeUndefined();
    });
  });

  it('starts fresh for a different answer (no leftover error or lock)', async () => {
    const api = fakeApi();
    api.set.mockRejectedValueOnce(new FeedbackError('denied', 'no'));
    const { result, rerender } = await setup(api);
    await act(() => result.current.rate(1));
    expect(result.current.locked).toBe(true);

    rerender({ messageId: MSG2 });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.locked).toBe(false);
    expect(result.current.saveError).toBeNull();
    expect(result.current.feedback).toBeNull();
  });
});
