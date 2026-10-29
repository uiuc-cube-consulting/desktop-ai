import { AlertTriangle, CircleCheck, Info, OctagonX, WifiOff, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type Tone = 'info' | 'warning' | 'error' | 'success' | 'offline';

const TONE: Record<Tone, { icon: LucideIcon; box: string; icon_: string }> = {
  info: { icon: Info, box: 'border-brand/20 bg-brand-tint', icon_: 'text-brand' },
  warning: { icon: AlertTriangle, box: 'border-gold/40 bg-warning-tint', icon_: 'text-gold-deep' },
  error: { icon: OctagonX, box: 'border-danger/25 bg-danger-tint', icon_: 'text-danger' },
  success: { icon: CircleCheck, box: 'border-success/25 bg-success-tint', icon_: 'text-success' },
  offline: { icon: WifiOff, box: 'border-border-strong bg-subtle', icon_: 'text-muted' },
};

/**
 * Something went wrong (or needs attention) and here's what to do. Always give a next action.
 * `layout="page"` centers it for whole-screen errors (Supabase unreachable, no access).
 */
export function ErrorState({
  tone = 'error',
  icon,
  title,
  description,
  action,
  layout = 'inline',
  className,
}: {
  tone?: Tone;
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  layout?: 'inline' | 'page';
  className?: string;
}) {
  const t = TONE[tone];
  const Icon = icon ?? t.icon;
  if (layout === 'page') {
    return (
      <div
        className={cn(
          'mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center',
          className,
        )}
      >
        <span
          className={cn('inline-flex size-10 items-center justify-center rounded-lg border', t.box)}
        >
          <Icon className={cn('size-5', t.icon_)} aria-hidden />
        </span>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {description && <div className="text-sm leading-relaxed text-muted">{description}</div>}
        {action && <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div>}
      </div>
    );
  }
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded-lg border p-3', t.box, className)}
    >
      <Icon className={cn('mt-px size-4 shrink-0', t.icon_)} aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="text-ui font-semibold text-fg">{title}</div>
        {description && (
          // Raw error text can be very long: it scrolls instead of pushing the page down.
          <div className="mt-0.5 max-h-40 overflow-y-auto text-ui leading-relaxed break-words text-fg/80">
            {description}
          </div>
        )}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

/** A one-line version of ErrorState for hints and warnings inside a flow. */
export function Notice({
  tone = 'info',
  children,
  action,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const t = TONE[tone];
  const Icon = t.icon;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-center gap-2 rounded-md border px-3 py-2 text-ui',
        t.box,
        className,
      )}
    >
      <Icon className={cn('size-4 shrink-0', t.icon_)} aria-hidden />
      <div className="min-w-0 flex-1 text-fg">{children}</div>
      {action}
    </div>
  );
}
