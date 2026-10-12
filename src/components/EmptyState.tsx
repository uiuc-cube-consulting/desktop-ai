import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Nothing here yet: say what goes here and offer the next step. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'mx-auto flex max-w-md flex-col items-center text-center',
        compact ? 'gap-2 py-8' : 'gap-3 py-16',
        className,
      )}
    >
      {Icon && (
        <span className="mb-1 inline-flex size-10 items-center justify-center rounded-lg border border-border bg-subtle text-muted">
          <Icon className="size-5" aria-hidden />
        </span>
      )}
      <h2 className={cn('font-semibold text-fg', compact ? 'text-sm' : 'text-base')}>{title}</h2>
      {description && <div className="text-ui leading-relaxed text-muted">{description}</div>}
      {action && <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
