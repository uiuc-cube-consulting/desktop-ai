// The screen's memory for ONE answer's rating: what is saved, what to show right now, and
// whether a save is running or has failed. The rules for what a click means live in
// feedbackModel.ts, and the database calls in feedbackApi.ts; this hook joins them.
//
// What the person sees, in plain words:
//   * click a thumb -> it lights up immediately (optimistic), the save happens behind it
//   * the save fails -> it snaps back to what is really saved, with an error and a Retry
//   * the database says "not allowed" -> snap back, lock the buttons, no Retry
//   * clicks while a save is running are ignored (so responses can never arrive out of order)
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FeedbackError,
  clearFeedback,
  listMyFeedback,
  setFeedback,
  type FeedbackClient,
} from './feedbackApi';
import { nextAction, setComment, type Feedback, type Rating } from './feedbackModel';

/** The three database calls the hook needs. Tests pass a fake one. */
export interface FeedbackApi {
  list(userId: string, messageIds: string[]): Promise<Map<string, Feedback>>;
  set(userId: string, messageId: string, feedback: Feedback): Promise<void>;
  clear(userId: string, messageId: string): Promise<void>;
}

/** Attach a Supabase client to the three calls. */
export function bindFeedbackApi(client: FeedbackClient): FeedbackApi {
  return {
    list: (userId, messageIds) => listMyFeedback(client, userId, messageIds),
    set: (userId, messageId, feedback) => setFeedback(client, userId, messageId, feedback),
    clear: (userId, messageId) => clearFeedback(client, userId, messageId),
  };
}

/**
 * - idle:        no answer to rate yet
 * - loading:     fetching my existing rating
 * - ready:       buttons can be used
 * - load-failed: could not fetch my rating, so we do not guess; Retry reloads
 */
export type FeedbackStatus = 'idle' | 'loading' | 'ready' | 'load-failed';

/** One per answer shown. When the answer changes (or the screen goes away) it is marked stale,
 *  and any request still running for it is ignored when it finishes. */
interface Scope {
  stale: boolean;
}

export function useMessageFeedback({
  api,
  userId,
  messageId,
}: {
  api: FeedbackApi;
  userId: string;
  messageId: string | null;
}) {
  const initialStatus: FeedbackStatus = messageId ? 'loading' : 'idle';
  const [status, setStatus] = useState<FeedbackStatus>(initialStatus);
  const [feedback, setShown] = useState<Feedback | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<FeedbackError | null>(null);
  const [locked, setLocked] = useState(false);

  // A different answer (or user) means a fresh start. Done while rendering, which is React's
  // recommended way to reset state when an input changes (no extra render from an effect).
  const key = messageId ? `${userId}:${messageId}` : null;
  const [lastKey, setLastKey] = useState(key);
  if (key !== lastKey) {
    setLastKey(key);
    setStatus(initialStatus);
    setShown(null);
    setSaving(false);
    setSaveError(null);
    setLocked(false);
  }

  // Refs hold the latest values for code that runs after an `await`, and make the "ignore clicks
  // while saving" check work even between two clicks in the same instant (before a re-render).
  const apiRef = useRef(api);
  const statusRef = useRef<FeedbackStatus>(initialStatus);
  const confirmedRef = useRef<Feedback | null>(null); // what the database really has
  const savingRef = useRef(false);
  const lockedRef = useRef(false);
  const retryRef = useRef<{ next: Feedback | null } | null>(null);
  const scopeRef = useRef<Scope>({ stale: false });

  useEffect(() => {
    apiRef.current = api; // callers may pass a new object every render; that must not reload
  });

  const updateStatus = useCallback((next: FeedbackStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const load = useCallback(
    async (scope: Scope) => {
      if (!messageId) return;
      try {
        const found = await apiRef.current.list(userId, [messageId]);
        if (scope.stale) return;
        confirmedRef.current = found.get(messageId) ?? null;
        setShown(confirmedRef.current);
        updateStatus('ready');
      } catch {
        if (scope.stale) return;
        updateStatus('load-failed');
      }
    },
    [messageId, userId, updateStatus],
  );

  // Start a scope for this answer and load my existing rating.
  useEffect(() => {
    const scope: Scope = { stale: false };
    scopeRef.current = scope;
    confirmedRef.current = null;
    savingRef.current = false;
    lockedRef.current = false;
    retryRef.current = null;
    statusRef.current = messageId ? 'loading' : 'idle';
    void load(scope);
    return () => {
      scope.stale = true; // leaving: anything still in flight is now ignored
    };
  }, [messageId, userId, load]);

  /** Save `next` (null = remove the rating). Shows it at once and rolls back if the save fails. */
  const persist = useCallback(
    async (next: Feedback | null): Promise<boolean> => {
      if (!messageId) return false;
      const scope = scopeRef.current;
      savingRef.current = true;
      retryRef.current = null;
      setSaving(true);
      setSaveError(null);
      setShown(next); // optimistic
      try {
        if (next) await apiRef.current.set(userId, messageId, next);
        else await apiRef.current.clear(userId, messageId);
        if (scope.stale) return false;
        confirmedRef.current = next;
        savingRef.current = false;
        setSaving(false);
        return true;
      } catch (e) {
        if (scope.stale) return false;
        const error =
          e instanceof FeedbackError
            ? e
            : new FeedbackError('failed', e instanceof Error ? e.message : 'Request failed');
        setShown(confirmedRef.current); // roll back to what is really saved
        savingRef.current = false;
        setSaving(false);
        setSaveError(error);
        if (error.kind === 'denied') {
          lockedRef.current = true;
          setLocked(true);
        } else {
          retryRef.current = { next }; // what Retry will try again
        }
        return false;
      }
    },
    [messageId, userId],
  );

  const canAct = () => statusRef.current === 'ready' && !savingRef.current && !lockedRef.current;

  /** Click 👍 (1) or 👎 (-1). */
  const rate = useCallback(
    async (rating: Rating): Promise<void> => {
      if (!canAct()) return;
      const action = nextAction(confirmedRef.current, rating);
      await persist(action.type === 'clear' ? null : action.feedback);
    },
    [persist],
  );

  /** Add, edit or clear the comment on a 👎. Returns true if it was saved. */
  const saveComment = useCallback(
    async (text: string): Promise<boolean> => {
      if (!canAct()) return false;
      let next: Feedback;
      try {
        next = setComment(confirmedRef.current, text);
      } catch {
        return false; // not a thumbs-down, or too long: nothing to save
      }
      return persist(next);
    },
    [persist],
  );

  /** Try again after a failed load or a failed save. */
  const retry = useCallback(() => {
    if (statusRef.current === 'load-failed') {
      updateStatus('loading');
      void load(scopeRef.current);
      return;
    }
    if (savingRef.current || lockedRef.current) return;
    const pending = retryRef.current;
    if (pending) void persist(pending.next);
  }, [load, persist, updateStatus]);

  return { status, feedback, saving, saveError, locked, rate, saveComment, retry };
}
