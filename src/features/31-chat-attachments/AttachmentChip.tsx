import {
  File as FileIcon,
  FileSpreadsheet,
  FileText,
  FileWarning,
  FileX,
  Presentation,
  X,
} from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { fileSizeLabel } from './fileAttachments';

/**
 * Chip for a file attached from the laptop (issue 108). Shows reading / ready / error states in
 * the composer, and an availability state in chat history (file text is never stored). Pass
 * `onRemove` only in the composer; omit it in history.
 */
export function AttachmentChip({
  name,
  mime,
  size,
  reading = false,
  error,
  unavailable = false,
  onRemove,
  className,
}: {
  name: string;
  mime: string;
  size: number;
  /** While the file is being extracted on the laptop. */
  reading?: boolean;
  /** Error message when the file couldn't be read. */
  error?: string;
  /** After reload: file text isn't available for follow-up questions. */
  unavailable?: boolean;
  /** Removes the chip from the composer. Omit in history. */
  onRemove?: () => void;
  className?: string;
}) {
  const sizeLabel = fileSizeLabel(size);
  const iconCls = cn('size-3.5 shrink-0', error ? 'text-danger' : 'text-muted');

  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center rounded-md border text-xs',
        error
          ? 'border-danger/40 bg-danger-tint text-danger'
          : unavailable
            ? 'border-border bg-subtle text-muted'
            : 'border-border bg-subtle text-fg',
        className,
      )}
      title={unavailable ? `${name} · Not on this laptop` : `${name} · ${sizeLabel}`}
    >
      <span className="inline-flex min-w-0 items-center gap-1.5 py-1 pr-1.5 pl-2">
        {reading ? (
          <Spinner className="size-3.5 shrink-0" />
        ) : error ? (
          <FileX className={iconCls} aria-hidden />
        ) : unavailable ? (
          <FileWarning className={iconCls} aria-hidden />
        ) : mime.includes('spreadsheet') || mime.includes('xlsx') ? (
          <FileSpreadsheet className={iconCls} aria-hidden />
        ) : mime.includes('presentation') || mime.includes('pptx') ? (
          <Presentation className={iconCls} aria-hidden />
        ) : mime.includes('pdf') ||
          mime.includes('word') ||
          mime.includes('docx') ||
          mime === 'text/plain' ||
          mime === 'text/markdown' ? (
          <FileText className={iconCls} aria-hidden />
        ) : (
          <FileIcon className={iconCls} aria-hidden />
        )}
        <span className="truncate font-medium">{name}</span>
        <span className="shrink-0 text-muted">
          {error
            ? error
            : unavailable
              ? '· Not on this laptop'
              : reading
                ? '· Reading…'
                : `· ${sizeLabel}`}
        </span>
      </span>
      {onRemove && !reading && (
        <button
          type="button"
          onClick={onRemove}
          className="mr-0.5 rounded-sm p-0.5 text-muted hover:bg-subtle-hover hover:text-fg"
          aria-label={`Remove ${name}`}
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
    </span>
  );
}
