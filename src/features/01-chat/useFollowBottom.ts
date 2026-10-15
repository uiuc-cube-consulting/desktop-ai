import { useLayoutEffect, useRef, type RefObject } from 'react';

/** Within this many pixels of the bottom counts as "at the bottom". */
export const NEAR_BOTTOM_PX = 80;

export function isNearBottom(
  el: Pick<HTMLElement, 'scrollTop' | 'scrollHeight' | 'clientHeight'>,
  threshold = NEAR_BOTTOM_PX,
): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
}

/**
 * Keeps a scroll container pinned to the bottom while content grows (a streaming answer),
 * but only if the user was already at the bottom: scrolling up to read stops the following,
 * and scrolling back down resumes it. `jumpKey` changing (e.g. a new message sent) always
 * scrolls down. Instant, never smooth, so it also respects reduced motion.
 */
export function useFollowBottom(
  ref: RefObject<HTMLElement | null>,
  contentKey: unknown,
  jumpKey: unknown,
) {
  const pinned = useRef(true);
  const lastJump = useRef(jumpKey);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      pinned.current = isNearBottom(el);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [ref]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (jumpKey !== lastJump.current) {
      lastJump.current = jumpKey;
      pinned.current = true;
    }
    if (pinned.current) el.scrollTop = el.scrollHeight;
  }, [ref, contentKey, jumpKey]);
}
