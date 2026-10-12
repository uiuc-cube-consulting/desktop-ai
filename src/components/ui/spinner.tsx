import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Spinner({ label, className }: { label?: string; className?: string }) {
  return (
    <span
      role="status"
      className={cn('inline-flex items-center gap-2 text-ui text-muted', className)}
    >
      <Loader2 className="size-4 animate-spin" aria-hidden />
      {label ?? <span className="sr-only">Loading</span>}
    </span>
  );
}
