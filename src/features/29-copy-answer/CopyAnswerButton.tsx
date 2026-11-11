import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Source } from '@/lib/types';
import { cn } from '@/lib/utils';
import { copyText } from './copyText';

/** Copies an assistant answer as clean text: no citation markers, with a Sources list. */
export function CopyAnswerButton({
  text,
  sources,
  className,
}: {
  text: string;
  sources: Source[];
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn('text-muted', className)}
      aria-label={copied ? 'Copied' : 'Copy answer'}
      onClick={() => {
        void navigator.clipboard.writeText(copyText(text, sources)).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? 'Copied' : 'Copy'}
    </Button>
  );
}
