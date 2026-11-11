import {
  FileSpreadsheet,
  FileText,
  FileWarning,
  MessageSquareText,
  Presentation,
  StickyNote,
  type LucideIcon,
} from 'lucide-react';
import type { Source } from '@/lib/types';
import { cn } from '@/lib/utils';

const ICONS = {
  chat: MessageSquareText,
  note: StickyNote,
  file: FileText,
  unsupported: FileWarning,
  sheet: FileSpreadsheet,
  slides: Presentation,
  doc: FileText,
} satisfies Record<string, LucideIcon>;

function iconKey(s: Source): keyof typeof ICONS {
  if (s.kind === 'file') {
    if (s.mime.includes('spreadsheet') || s.mime.includes('xlsx')) return 'sheet';
    if (s.mime.includes('presentation') || s.mime.includes('pptx')) return 'slides';
    return 'file';
  }
  if (s.kind !== 'drive') return s.kind;
  if (s.unsupported) return 'unsupported';
  if (s.mimeType.includes('spreadsheet')) return 'sheet';
  if (s.mimeType.includes('presentation')) return 'slides';
  return 'doc';
}

function SourceIcon({ source, className }: { source: Source; className?: string }) {
  const Icon = ICONS[iconKey(source)];
  return <Icon aria-hidden className={className} />;
}

export function sourceKindLabel(s: Source): string {
  if (s.kind === 'chat') return 'Project chat';
  if (s.kind === 'note') return 'Project note';
  if (s.kind === 'file') return 'Attached file';
  return 'Google Drive';
}

/**
 * One numbered source under an answer: a project chat, a project note or a Drive file.
 * `projectName` is for cross-project answers (wired up in issue #30).
 */
export function SourceCard({
  n,
  source,
  projectName,
  highlighted = false,
  onOpen,
  id,
}: {
  n: number;
  source: Source;
  projectName?: string;
  highlighted?: boolean;
  onOpen?: () => void;
  id?: string;
}) {
  const unsupported = source.kind === 'drive' && source.unsupported;
  return (
    <button
      type="button"
      id={id}
      onClick={onOpen}
      className={cn(
        'group flex w-full min-w-0 flex-col gap-1 rounded-md border bg-surface p-2.5 text-left transition-[border-color,background-color,box-shadow]',
        'hover:border-border-strong hover:bg-hover',
        unsupported && 'border-dashed',
        highlighted && 'border-brand bg-brand-tint/50 ring-2 ring-brand/15 hover:border-brand',
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          className={cn(
            'inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-sm bg-subtle px-1 text-[11px] font-semibold text-muted',
            highlighted && 'bg-brand text-background',
          )}
        >
          {n}
        </span>
        <SourceIcon
          source={source}
          className={cn('size-3.5 shrink-0 text-muted', unsupported && 'text-gold-deep')}
        />
        <span className="truncate text-ui font-semibold">
          {source.kind === 'file' ? source.name : source.title}
        </span>
      </div>
      <div className="truncate text-[11px] text-muted">
        {sourceKindLabel(source)}
        {projectName && <> · {projectName}</>}
        {source.kind === 'file' && <> · {(source.size / 1024).toFixed(0)} KB</>}
      </div>
      {source.kind === 'file' ? (
        <div className="text-xs text-muted">Read on this laptop · text not stored</div>
      ) : unsupported ? (
        <div className="text-xs text-warning">
          {source.snippet || "Can't read this file type. Open it in Drive instead."}
        </div>
      ) : (
        <div className="line-clamp-2 text-xs leading-snug text-muted">{source.snippet}</div>
      )}
    </button>
  );
}
