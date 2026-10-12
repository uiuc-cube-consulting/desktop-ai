import { cn } from '@/lib/utils';

// TODO(#LOGO): swap this wordmark for the real CUBE logo once `src/assets/cube-logo.png`
// (or an SVG) is added. Tracked as a good first issue.

/** CUBE wordmark: Archivo 800, tight tracking, a gold square as the "cube". */
export function Logo({ className, subtitle = true }: { className?: string; subtitle?: boolean }) {
  return (
    <span className={cn('inline-flex items-baseline gap-1.5 select-none', className)}>
      <span className="inline-flex items-center gap-1 text-[17px] leading-none font-extrabold tracking-[-0.02em] text-fg">
        <span aria-hidden className="inline-block size-2.5 rounded-[2px] bg-gold" />
        CUBE
      </span>
      {subtitle && <span className="text-xs font-medium tracking-wide text-muted">Desktop AI</span>}
    </span>
  );
}

/** Square app mark for avatars and empty states. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-8 items-center justify-center rounded-md border border-border bg-dark text-[8px] font-extrabold tracking-tight text-gold',
        className,
      )}
    >
      CUBE
    </span>
  );
}
