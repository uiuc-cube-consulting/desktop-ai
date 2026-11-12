// The 👍 / 👎 buttons under an answer, and the optional comment on a 👎.
//
// This component only DISPLAYS state it is given and reports clicks; useMessageFeedback holds
// the state and talks to the database (AnswerFeedback joins the two). That split keeps this file
// easy to test, and the database is what actually enforces who may rate.
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { CollapsibleText } from '@/components/CollapsibleText';
import { Notice } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { FeedbackError } from './feedbackApi';
import { COMMENT_MAX, type Feedback, type Rating } from './feedbackModel';
import type { FeedbackStatus } from './useMessageFeedback';

export interface FeedbackButtonsProps {
  status: FeedbackStatus;
  /** What to show as selected (already includes an unsaved, optimistic change). */
  feedback: Feedback | null;
  saving: boolean;
  saveError: FeedbackError | null;
  /** The database refused (e.g. access was removed): the thumbs are switched off. */
  locked: boolean;
  onRate: (rating: Rating) => void | Promise<void>;
  /** Save a comment on the 👎. Resolves true if it was saved. Empty text removes the comment. */
  onSaveComment: (text: string) => Promise<boolean>;
  onRetry: () => void;
  /**
   * For older answers: keep the whole row invisible until the answer is hovered (or focused).
   * It stays visible while there is something to act on: an open comment box, a save in progress
   * or an error. The enclosing answer must have the `group/answer` class.
   */
  revealOnHover?: boolean;
  /** Other controls for the same row, e.g. Regenerate for the chat's owner. */
  children?: ReactNode;
}

function Thumb({
  rating,
  selected,
  disabled,
  onClick,
}: {
  rating: Rating;
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = rating === 1 ? ThumbsUp : ThumbsDown;
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={rating === 1 ? 'Good answer' : 'Bad answer'}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      // The selected thumb is the same quiet grey, just filled in (gold is reserved for the main
      // action and purple for links). The fill, not colour, carries the state; aria-pressed
      // carries it for screen readers.
      className="text-muted"
    >
      <Icon className={cn(selected && 'fill-current')} />
    </Button>
  );
}

function CommentEditor({
  initial,
  saving,
  onSave,
  onCancel,
}: {
  initial: string;
  saving: boolean;
  onSave: (text: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
    >
      <Textarea
        autoFocus
        aria-label="What was wrong with this answer? (optional)"
        placeholder="What was wrong? (optional)"
        maxLength={COMMENT_MAX}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted">
          {draft.length}/{COMMENT_MAX}
        </span>
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button size="sm" type="submit" disabled={saving}>
            Save
          </Button>
        </div>
      </div>
    </form>
  );
}

export function FeedbackButtons({
  status,
  feedback,
  saving,
  saveError,
  locked,
  onRate,
  onSaveComment,
  onRetry,
  revealOnHover = false,
  children,
}: FeedbackButtonsProps) {
  const [editing, setEditing] = useState(false);
  const rating = feedback?.rating ?? null;
  // The editor belongs to a 👎; if the rating changes, it goes away.
  const editorOpen = editing && rating === -1;
  const thumbsDisabled = status !== 'ready' || locked;
  // Older answers: the row floats over the gap between answers (so it adds no height) and fades in
  // on hover. Opacity, not display:none, so keyboard and screen-reader users can still reach it.
  // Things that need room (an open comment box, an error message) use the normal layout. A save in
  // progress does NOT: switching layouts mid-save pushed the page down ~40px and back, a visible
  // glitch. While saving the row simply stays visible where it is.
  const quiet = revealOnHover && !editorOpen && !saveError && status !== 'load-failed';

  const rate = (r: Rating) => {
    setEditing(false);
    void onRate(r);
  };

  const retry = (
    <Button size="sm" onClick={onRetry}>
      Try again
    </Button>
  );

  const thumbs = status !== 'idle' && (
    <div role="group" aria-label="Rate this answer" className="-ml-1.5 flex items-center">
      <Thumb rating={1} selected={rating === 1} disabled={thumbsDisabled} onClick={() => rate(1)} />
      <Thumb
        rating={-1}
        selected={rating === -1}
        disabled={thumbsDisabled}
        onClick={() => rate(-1)}
      />
    </div>
  );

  const addCommentLink = (
    <Button
      variant="link"
      size="sm"
      className="px-0 text-muted hover:text-fg"
      onClick={() => setEditing(true)}
    >
      Add a comment (optional)
    </Button>
  );

  const editCommentLink = (
    <Button
      variant="link"
      size="sm"
      className="px-0 text-muted hover:text-fg"
      onClick={() => setEditing(true)}
    >
      Edit comment
    </Button>
  );

  const commentView = (
    <div className="space-y-1">
      {/* A comment can be 2,000 characters or one unbroken word: clip and wrap it. */}
      <CollapsibleText
        lines={4}
        className="text-ui leading-relaxed break-words whitespace-pre-wrap text-muted"
      >
        {feedback?.comment}
      </CollapsibleText>
      <div className="flex items-center gap-3">
        {editCommentLink}
        <Button
          variant="link"
          size="sm"
          className="px-0 text-muted hover:text-fg"
          onClick={() => void onSaveComment('')}
        >
          Remove comment
        </Button>
      </div>
    </div>
  );

  if (quiet) {
    // Everything for this answer lives in ONE floating line: no comment text, no second row.
    // A comment can be 2,000 characters; showing it here would overlap the next message. Its text
    // appears only when "Edit comment" opens the editor (which uses the normal layout).
    return (
      <div className="relative">
        <div
          className={cn(
            'absolute top-0.5 left-0 flex items-center gap-3 whitespace-nowrap',
            saving
              ? 'opacity-100'
              : 'opacity-0 transition-opacity group-hover/answer:opacity-100 has-[:focus-visible]:opacity-100',
          )}
        >
          {thumbs}
          {children}
          {rating === -1 && (feedback?.comment ? editCommentLink : addCommentLink)}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center gap-3">
        {thumbs}
        {children}
      </div>

      {status === 'load-failed' && (
        <Notice tone="error" action={retry}>
          Couldn’t load your rating.
        </Notice>
      )}
      {saveError &&
        (locked ? (
          <Notice tone="warning">You can no longer rate this answer.</Notice>
        ) : (
          // While the comment editor is open, its own Save button is the retry.
          <Notice tone="error" action={editorOpen ? undefined : retry}>
            {editorOpen
              ? 'Couldn’t save your comment. Check your connection and try again.'
              : 'Couldn’t save your rating. Check your connection and try again.'}
          </Notice>
        ))}

      {rating === -1 &&
        (editorOpen ? (
          <CommentEditor
            initial={feedback?.comment ?? ''}
            saving={saving}
            onCancel={() => setEditing(false)}
            onSave={(text) => {
              void onSaveComment(text).then((ok) => ok && setEditing(false));
            }}
          />
        ) : feedback?.comment ? (
          commentView
        ) : (
          addCommentLink
        ))}
    </div>
  );
}
