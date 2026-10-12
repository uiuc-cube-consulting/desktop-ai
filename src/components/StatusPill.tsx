import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export type LocalModelState = 'checking' | 'ok' | 'loading' | 'down';

/** One sentence on what stays local vs. what's saved. Keep in sync with docs/PRIVACY.md. */
export const PRIVACY_SUMMARY =
  'The AI model runs on this laptop: your questions and Google Drive files are processed here and never sent to an AI company. Chats and project notes are saved to CUBE’s database so your project team can see them.';

const PLAIN: Record<LocalModelState, (model: string) => string> = {
  checking: () => 'Checking local AI',
  ok: (m) => `Running locally, ${m}`,
  loading: (m) => `Getting ${m} ready`,
  down: () => 'Local AI not running',
};

const DOT: Record<LocalModelState, string> = {
  checking: 'bg-grey',
  ok: 'bg-dot-ok',
  loading: 'bg-dot-warn animate-pulse',
  down: 'bg-dot-error',
};

/**
 * "Running locally · qwen3:8b". Always visible, so privacy is visible.
 * Green = Ollama up with the model; amber = model downloading/loading; red = Ollama down.
 */
export function StatusPill({
  state,
  model,
  progress,
  onFix,
  compact = false,
  className,
}: {
  state: LocalModelState;
  model: string;
  /** 0..1 while a model download is running. */
  progress?: number | null;
  onFix?: () => void;
  /** Dot only (collapsed sidebar). */
  compact?: boolean;
  className?: string;
}) {
  const text =
    state === 'ok' ? (
      <>
        Running locally · <span className="font-mono text-[11px]">{model}</span>
      </>
    ) : state === 'loading' ? (
      <>
        Getting {model} ready{progress != null && ` · ${Math.round(progress * 100)}%`}
      </>
    ) : state === 'down' ? (
      'Local AI not running'
    ) : (
      'Checking local AI…'
    );
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          tabIndex={0}
          role="status"
          aria-label={`${PLAIN[state](model)}. ${PRIVACY_SUMMARY}`}
          className={cn(
            'inline-flex h-7 max-w-full min-w-0 items-center gap-2 rounded-full border border-border bg-surface pr-3 pl-2.5 text-xs text-fg',
            compact && 'size-7 justify-center p-0',
            className,
          )}
        >
          <span aria-hidden className={cn('size-2 shrink-0 rounded-full', DOT[state])} />
          {!compact && <span className="truncate">{text}</span>}
          {!compact && state === 'down' && onFix && (
            <button
              type="button"
              onClick={onFix}
              className="shrink-0 font-semibold text-brand hover:underline"
            >
              Fix
            </button>
          )}
        </div>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-72 text-left leading-snug">
        {state === 'down' && (
          <p className="mb-1 font-semibold">
            Ollama isn’t reachable on this laptop. Open the Ollama app, or click Fix.
          </p>
        )}
        {PRIVACY_SUMMARY}
      </TooltipContent>
    </Tooltip>
  );
}
