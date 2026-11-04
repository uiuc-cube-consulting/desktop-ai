import { FileText, X } from 'lucide-react';
import { useState } from 'react';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { countLines } from '@/lib/pastedText';
import { cn } from '@/lib/utils';

/**
 * Long pasted text, collapsed to one line (#90). Click to read it in a dialog. Pass
 * `onRemove` in the composer; leave it out in chat history.
 */
export function PastedTextChip({
  text,
  index,
  onRemove,
  className,
}: {
  text: string;
  /** 1-based; matches "Pasted text 1" in what the model sees. */
  index?: number;
  onRemove?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const lines = countLines(text);
  const lineLabel = `${lines.toLocaleString('en-US')} ${lines === 1 ? 'line' : 'lines'}`;
  const title = index ? `Pasted text ${index}` : 'Pasted text';
  return (
    <>
      <span
        className={cn(
          'inline-flex max-w-full items-center rounded-md border border-border bg-subtle text-xs',
          className,
        )}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-w-0 items-center gap-1.5 rounded-md py-1 pr-1.5 pl-2 hover:bg-subtle-hover"
          aria-label={`${title}, ${lineLabel}. Show it`}
        >
          <FileText className="size-3.5 shrink-0 text-muted" aria-hidden />
          <span className="truncate font-medium">Pasted text</span>
          <span className="shrink-0 text-muted">· {lineLabel}</span>
        </button>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="mr-0.5 rounded-sm p-0.5 text-muted hover:bg-subtle-hover hover:text-fg"
            aria-label={`Remove ${title.toLowerCase()}`}
          >
            <X className="size-3.5" aria-hidden />
          </button>
        )}
      </span>
      {open && (
        <Dialog open onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>
                {lineLabel} · {text.length.toLocaleString('en-US')} characters
              </DialogDescription>
            </DialogHeader>
            {/* The dialog caps its height; this box fills the rest and scrolls. */}
            <DialogBody
              tabIndex={0}
              aria-label={`${title} contents`}
              className="m-0 rounded-md border border-border bg-subtle px-3 py-3 focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap">{text}</pre>
            </DialogBody>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
