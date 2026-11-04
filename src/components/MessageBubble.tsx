import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { CollapsibleText } from './CollapsibleText';

/** While collapsed, render only this much; 10 lines never need more. */
const COLLAPSED_CHARS = 4_000;

/**
 * A user's message in chat history. Messages longer than ~10 lines collapse behind
 * "Show more", and long URLs wrap instead of widening the chat. Attachments (pasted text
 * chips) go above the bubble via `attachments`.
 */
export function MessageBubble({
  text,
  attachments,
  className,
}: {
  text: string;
  attachments?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-end gap-1.5', className)}>
      {attachments && (
        <div className="flex max-w-[85%] flex-wrap justify-end gap-1.5">{attachments}</div>
      )}
      {text && (
        <div className="flex max-w-[85%] min-w-0 flex-col items-start rounded-xl rounded-br-sm border border-border bg-subtle px-4 py-2.5 text-sm leading-relaxed">
          <CollapsibleText lines={10} className="w-full whitespace-pre-wrap">
            {(expanded) =>
              expanded || text.length <= COLLAPSED_CHARS ? text : text.slice(0, COLLAPSED_CHARS)
            }
          </CollapsibleText>
        </div>
      )}
    </div>
  );
}
