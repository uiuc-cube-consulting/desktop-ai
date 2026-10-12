import { cn } from '@/lib/utils';

/** Determinate when `value` is 0..1; indeterminate (sliding) when null. */
export function Progress({ value, className }: { value: number | null; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value == null ? undefined : Math.round(value * 100)}
      className={cn('relative h-1.5 w-full overflow-hidden rounded-full bg-fg/[0.08]', className)}
    >
      <div
        className={cn(
          'h-full rounded-full bg-gold transition-[width] duration-300',
          value == null && 'absolute w-1/3 animate-pulse',
        )}
        style={value == null ? undefined : { width: `${Math.max(2, Math.round(value * 100))}%` }}
      />
    </div>
  );
}
