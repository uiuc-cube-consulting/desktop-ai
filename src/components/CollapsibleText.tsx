import { ChevronDown, ChevronUp } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ElementType, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Fade the last line out so it's clear there's more.
const FADE = 'linear-gradient(to bottom, black calc(100% - 1.5lh), transparent)';

/**
 * Long content, clipped to `lines` lines with a "Show more" toggle. The toggle only appears
 * when the content really is taller than that, so short content looks exactly as before.
 * Used for user messages in chat history, long quotes in answers and long project notes.
 *
 * Pass a function as `children` to render less while collapsed (e.g. the first few thousand
 * characters of a 2,000-line message), so huge content doesn't cost layout time until opened.
 */
export function CollapsibleText({
  children,
  lines = 10,
  as: Tag = 'div',
  className,
  toggleClassName,
}: {
  children: ReactNode | ((expanded: boolean) => ReactNode);
  lines?: number;
  as?: ElementType;
  className?: string;
  toggleClassName?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const content = typeof children === 'function' ? children(expanded) : children;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    check();
    if (typeof ResizeObserver === 'undefined') return; // jsdom
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [expanded, content]);

  const clipped = !expanded && overflows;
  return (
    <>
      <Tag
        ref={ref}
        data-collapsed={clipped ? '' : undefined}
        style={
          expanded
            ? undefined
            : {
                maxHeight: `${lines}lh`,
                ...(clipped && { maskImage: FADE, WebkitMaskImage: FADE }),
              }
        }
        className={cn(!expanded && 'overflow-hidden', className)}
      >
        {content}
      </Tag>
      {(overflows || expanded) && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((e) => !e)}
          className={cn(
            'mt-1 inline-flex items-center gap-1 rounded-sm text-xs font-medium text-brand hover:underline',
            toggleClassName,
          )}
        >
          {expanded ? 'Show less' : 'Show more'}
          {expanded ? (
            <ChevronUp className="size-3.5" aria-hidden />
          ) : (
            <ChevronDown className="size-3.5" aria-hidden />
          )}
        </button>
      )}
    </>
  );
}
