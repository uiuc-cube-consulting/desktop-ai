// Tiny shared UI kit. Keep it small; use Tailwind classes directly in features.
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variants: Record<Variant, string> = {
  primary: 'bg-cube-navy text-white hover:bg-cube-navy/90 disabled:bg-slate-400',
  secondary: 'border border-slate-300 bg-white hover:bg-slate-50 disabled:text-slate-400',
  ghost: 'hover:bg-slate-100 disabled:text-slate-400',
  danger: 'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300',
};

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function ProgressBar({ fraction }: { fraction: number | null }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded bg-slate-200">
      <div
        className={`h-full bg-cube-orange transition-all ${fraction == null ? 'w-1/3 animate-pulse' : ''}`}
        style={fraction == null ? undefined : { width: `${Math.round(fraction * 100)}%` }}
      />
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-slate-500">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-cube-navy" />
      {label}
    </span>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={title}
        className="max-h-[85vh] w-[560px] overflow-y-auto rounded-lg bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <Button variant="ghost" onClick={onClose} aria-label="Close">
            ✕
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      {children}
    </div>
  );
}

export function roleLabel(role: string): string {
  return role === 'pm' ? 'PM' : role === 'sc' ? 'SC' : 'Consultant';
}
