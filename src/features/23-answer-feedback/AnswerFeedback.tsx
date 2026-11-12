// Thumbs up / down on one answer: the state hook joined to the buttons.
// ChatView puts this in the footer of every answer: always visible on the latest, hover-only on older ones. `children` are the extras only the
// chat's owner gets (Regenerate, speed), shown in the same row.
import type { ReactNode } from 'react';
import { FeedbackButtons } from './FeedbackButtons';
import { useMessageFeedback, type FeedbackApi } from './useMessageFeedback';

export function AnswerFeedback({
  api,
  userId,
  messageId,
  revealOnHover,
  children,
}: {
  api: FeedbackApi;
  userId: string;
  messageId: string;
  /** Older answers: show the row only while the answer is hovered. */
  revealOnHover?: boolean;
  children?: ReactNode;
}) {
  const f = useMessageFeedback({ api, userId, messageId });
  return (
    <FeedbackButtons
      status={f.status}
      feedback={f.feedback}
      saving={f.saving}
      saveError={f.saveError}
      locked={f.locked}
      onRate={f.rate}
      onSaveComment={f.saveComment}
      onRetry={f.retry}
      revealOnHover={revealOnHover}
    >
      {children}
    </FeedbackButtons>
  );
}
