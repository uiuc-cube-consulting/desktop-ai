// The rules of answer feedback, as plain functions with no React and no database.
// Keeping them separate means they can be tested exhaustively and the UI stays thin.

/** 1 = thumbs up, -1 = thumbs down. Matches the `rating` column (check: -1 or 1). */
export type Rating = 1 | -1;

/** One person's feedback on one answer. A thumbs-up never carries a comment. */
export interface Feedback {
  rating: Rating;
  comment: string | null;
}

/** Same limit as the database check on `message_feedback.comment`. */
export const COMMENT_MAX = 2000;

/** What to do in the database after a click: save this feedback, or remove the row. */
export type Action = { type: 'set'; feedback: Feedback } | { type: 'clear' };

/**
 * A click on 👍 or 👎.
 *  - Clicking the thumb that is already selected removes the rating (and its comment).
 *  - Anything else sets the rating. Comments belong to thumbs-down only, so a new rating or a
 *    flip always starts with no comment.
 */
export function nextAction(current: Feedback | null, click: Rating): Action {
  if (current?.rating === click) return { type: 'clear' };
  return { type: 'set', feedback: { rating: click, comment: null } };
}

/** Trim, and treat an empty comment as no comment. */
export function normalizeComment(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * Add, edit or clear (by passing empty text) the comment on a thumbs-down.
 * Throws if there is no thumbs-down to comment on, or the comment is too long.
 * (JS counts UTF-16 units and the database counts characters, so this is never more lenient
 * than the database.)
 */
export function setComment(current: Feedback | null, raw: string): Feedback {
  if (current?.rating !== -1) throw new Error('Comments are only for thumbs-down ratings');
  const comment = normalizeComment(raw);
  if (comment !== null && comment.length > COMMENT_MAX) throw new Error('Comment is too long');
  return { rating: -1, comment };
}
