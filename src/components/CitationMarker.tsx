import { cn } from '@/lib/utils';

/**
 * Inline citation "[1]" in an answer. Hover/focus highlights its source card; click scrolls
 * to it. Purple, because citations are links.
 */
export function CitationMarker({
  n,
  onHover,
  onActivate,
  className,
}: {
  n: number;
  onHover?: (n: number | null) => void;
  onActivate?: (n: number) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={`Source ${n}`}
      onMouseEnter={() => onHover?.(n)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(n)}
      onBlur={() => onHover?.(null)}
      onClick={() => onActivate?.(n)}
      className={cn(
        'mx-px inline-flex h-[18px] min-w-[18px] -translate-y-px items-center justify-center rounded-sm bg-brand-tint px-1 align-middle font-sans text-[11px] leading-none font-semibold text-brand transition-colors hover:bg-brand hover:text-background',
        className,
      )}
    >
      {n}
    </button>
  );
}
