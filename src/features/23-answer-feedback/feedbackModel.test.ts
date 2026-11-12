import { describe, expect, it } from 'vitest';
import {
  COMMENT_MAX,
  nextAction,
  normalizeComment,
  setComment,
  type Feedback,
  type Rating,
} from './feedbackModel';

const up: Feedback = { rating: 1, comment: null };
const down = (comment: string | null = null): Feedback => ({ rating: -1, comment });

/** Apply a click and return the resulting rating state (null = no rating). */
function click(current: Feedback | null, rating: Rating): Feedback | null {
  const action = nextAction(current, rating);
  return action.type === 'clear' ? null : action.feedback;
}

describe('nextAction (what a click on 👍 / 👎 does)', () => {
  it('rates an unrated answer, with no comment', () => {
    expect(nextAction(null, 1)).toEqual({ type: 'set', feedback: up });
    expect(nextAction(null, -1)).toEqual({ type: 'set', feedback: down() });
  });

  it('clicking the thumb that is already selected removes the rating', () => {
    expect(nextAction(up, 1)).toEqual({ type: 'clear' });
    expect(nextAction(down(), -1)).toEqual({ type: 'clear' });
  });

  it('clicking the selected thumb removes the comment with it', () => {
    expect(nextAction(down('pricing is outdated'), -1)).toEqual({ type: 'clear' });
  });

  it('flipping to the other thumb switches the rating and starts with no comment', () => {
    expect(nextAction(up, -1)).toEqual({ type: 'set', feedback: down() });
    expect(nextAction(down('pricing is outdated'), 1)).toEqual({ type: 'set', feedback: up });
  });

  it('stays consistent through many flips (compared with a simple reference model)', () => {
    // Deterministic pseudo-random clicks, so a failure is reproducible.
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 2 ** 32;
      return seed / 2 ** 32;
    };

    let state: Feedback | null = null;
    let expected: Rating | null = null; // the whole model: which thumb is selected, if any
    for (let i = 0; i < 500; i++) {
      const rating: Rating = rand() < 0.5 ? 1 : -1;
      const before: Feedback | null = state;

      state = click(state, rating);
      expected = expected === rating ? null : rating;

      expect(state?.rating ?? null).toBe(expected);
      // A thumbs-up never carries a comment.
      if (state?.rating === 1) expect(state.comment).toBeNull();
      // Any change of thumb drops the old comment.
      if (before && before.rating !== rating) expect(state?.comment ?? null).toBeNull();

      // Sometimes the person writes a comment on a thumbs-down, before the next click.
      if (state?.rating === -1 && rand() < 0.3) state = setComment(state, 'why');
    }
  });
});

describe('normalizeComment', () => {
  it('trims whitespace', () => {
    expect(normalizeComment('  pricing is outdated \n')).toBe('pricing is outdated');
  });

  it('turns an empty or whitespace-only comment into null', () => {
    expect(normalizeComment('')).toBeNull();
    expect(normalizeComment('   \n\t ')).toBeNull();
  });
});

describe('setComment (adding or editing a comment)', () => {
  it('adds a trimmed comment to a thumbs-down and keeps the rating', () => {
    expect(setComment(down(), '  wrong tier names  ')).toEqual(down('wrong tier names'));
  });

  it('replaces an existing comment', () => {
    expect(setComment(down('old'), 'new')).toEqual(down('new'));
  });

  it('an empty comment removes the comment but keeps the thumbs-down', () => {
    expect(setComment(down('old'), '   ')).toEqual(down());
  });

  it('is refused on a thumbs-up, because comments exist only on thumbs-down', () => {
    expect(() => setComment(up, 'great')).toThrow('Comments are only for thumbs-down ratings');
  });

  it('is refused when there is no rating yet', () => {
    expect(() => setComment(null, 'hello')).toThrow('Comments are only for thumbs-down ratings');
  });

  it('accepts exactly the maximum length and refuses one more character', () => {
    expect(COMMENT_MAX).toBe(2000);
    expect(setComment(down(), 'x'.repeat(COMMENT_MAX)).comment).toHaveLength(COMMENT_MAX);
    expect(() => setComment(down(), 'x'.repeat(COMMENT_MAX + 1))).toThrow('Comment is too long');
  });

  it('measures the length after trimming', () => {
    expect(setComment(down(), `  ${'x'.repeat(COMMENT_MAX)}  `).comment).toHaveLength(COMMENT_MAX);
  });
});
