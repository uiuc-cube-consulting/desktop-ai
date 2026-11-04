import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Top of a page: small eyebrow, title, optional description/badges, actions on the right. */
export function PageHeader({
  eyebrow,
  title,
  description,
  badges,
  actions,
  children,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  badges?: ReactNode;
  actions?: ReactNode;
  /** Rendered under the title row, e.g. Tabs. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('border-b border-border px-6 pt-5', !children && 'pb-4', className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {/* The header never grows with its text, so the tabs and page below stay reachable. */}
          {eyebrow && (
            <div className="mb-1 truncate text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              {eyebrow}
            </div>
          )}
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-xl font-bold tracking-tight">{title}</h1>
            {badges}
          </div>
          {description && <div className="mt-1 line-clamp-2 text-ui text-muted">{description}</div>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </header>
  );
}
