import { Eye } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Full-width strip under a header: you can look but not change anything here. */
export function ReadOnlyBanner({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="note"
      className={cn(
        'flex items-center gap-2 border-b border-border bg-subtle px-6 py-2 text-ui text-fg',
        className,
      )}
    >
      <Eye className="size-4 shrink-0 text-muted" aria-hidden />
      <span className="font-semibold">Read only</span>
      <span className="text-muted">·</span>
      <span className="min-w-0 truncate text-muted">{children}</span>
    </div>
  );
}
