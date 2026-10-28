import * as React from 'react';
import { useAutoGrow } from '@/lib/useAutoGrow';
import { cn } from '@/lib/utils';

/**
 * Grows with its text up to `maxLines` (5) and then scrolls inside. `rows` is the starting
 * height. Pass `autoGrow={false}` for a fixed-height area sized with a class (the notes editor).
 */
function Textarea({
  className,
  autoGrow = true,
  maxLines = 5,
  ref,
  ...props
}: React.ComponentProps<'textarea'> & { autoGrow?: boolean; maxLines?: number }) {
  const inner = React.useRef<HTMLTextAreaElement>(null);
  React.useImperativeHandle(ref, () => inner.current!);
  // `field-sizing: content` isn't in every WebView we ship on, so size it in JS too.
  useAutoGrow(inner, autoGrow ? String(props.value ?? props.defaultValue ?? '') : '', maxLines, {
    enabled: autoGrow,
  });
  return (
    <textarea
      ref={inner}
      data-slot="textarea"
      className={cn(
        'flex min-h-16 w-full overflow-y-auto rounded-md border border-input bg-surface px-2.5 py-2 text-ui transition-[color,box-shadow] outline-none placeholder:text-muted focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20',
        autoGrow && 'field-sizing-content resize-none',
        className,
      )}
      {...props}
      style={
        autoGrow ? { maxHeight: `calc(${maxLines}lh + 1rem + 2px)`, ...props.style } : props.style
      }
    />
  );
}

export { Textarea };
