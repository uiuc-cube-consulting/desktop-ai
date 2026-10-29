import { cn } from '@/lib/utils';

// The CUBE mark: a hexagonal cube drawn as three hatched faces. Kept in sync with
// public/favicon.svg and src-tauri/app-icon.svg (the source for `npx tauri icon`).
const MARK_PATH =
  'M12.93 28.69L47.23 8.89M12.93 35.26L47.23 15.46M12.93 41.83L47.23 22.03M12.93 48.40L47.23 28.60M12.93 54.97L47.23 35.17M12.93 61.54L47.23 41.74M12.93 68.11L47.23 48.31' +
  'M52.85 8.84L52.85 48.44M58.54 12.13L58.54 51.73M64.23 15.41L64.23 55.01M69.92 18.70L69.92 58.30M75.61 21.99L75.61 61.59M81.30 25.27L81.30 64.87M86.99 28.56L86.99 68.16' +
  'M15.78 72.96L50.07 92.76M21.47 69.67L55.77 89.47M27.16 66.39L61.46 86.19M32.85 63.10L67.15 82.90M38.54 59.81L72.84 79.61M44.23 56.53L78.53 76.33M49.93 53.24L84.22 73.04';

/**
 * The bare CUBE mark. Gold-deep on light grounds (plain gold blurs into cream at small sizes);
 * the token is light gold in dark mode. Size it with `size-*`.
 */
export function CubeMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth={3.1}
      strokeLinecap="round"
      aria-hidden
      className={cn('size-5 shrink-0 text-gold-deep', className)}
    >
      <path d={MARK_PATH} />
    </svg>
  );
}

/** CUBE wordmark: the mark plus Archivo 800 with tight tracking. */
export function Logo({ className, subtitle = true }: { className?: string; subtitle?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 select-none', className)}>
      <span className="inline-flex items-center gap-1.5 text-[17px] leading-none font-extrabold tracking-[-0.02em] text-fg">
        <CubeMark />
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
        'inline-flex size-8 items-center justify-center rounded-md border border-border bg-dark text-gold',
        className,
      )}
    >
      <CubeMark className="size-[70%] text-gold" />
    </span>
  );
}
