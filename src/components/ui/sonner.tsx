import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { Toaster as Sonner, toast, type ToasterProps } from 'sonner';

/** Mount once (App.tsx). Show toasts with `toast('Saved')`, `toast.error(...)`. */
const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="system"
    position="bottom-right"
    className="toaster group"
    icons={{
      success: <CircleCheckIcon className="size-4 text-success" />,
      info: <InfoIcon className="size-4 text-brand" />,
      warning: <TriangleAlertIcon className="size-4 text-gold-deep" />,
      error: <OctagonXIcon className="size-4 text-danger" />,
      loading: <Loader2Icon className="size-4 animate-spin" />,
    }}
    toastOptions={{
      classNames: {
        toast: 'font-sans text-ui shadow-pop',
        // A long error message scrolls inside the toast instead of running off-screen.
        content: 'min-w-0 max-h-[40vh] overflow-y-auto',
      },
    }}
    style={
      {
        '--normal-bg': 'var(--surface)',
        '--normal-text': 'var(--fg)',
        '--normal-border': 'var(--border)',
        '--border-radius': 'var(--radius)',
      } as React.CSSProperties
    }
    {...props}
  />
);

export { Toaster, toast };
