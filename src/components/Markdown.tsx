import { openUrl } from '@tauri-apps/plugin-opener';
import { Check, Copy } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { isTauri } from '@/lib/http';
import { cn } from '@/lib/utils';
import { CitationMarker } from './CitationMarker';

/** Turn [1] into a link we can intercept, so citations render as CitationMarkers. */
export function linkCitations(text: string, sourceCount: number): string {
  return text.replace(/\[(\d{1,2})\](?![(:])/g, (_whole, n: string) =>
    Number(n) >= 1 && Number(n) <= sourceCount ? `[[${n}]](#cite-${n})` : '',
  );
}

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node && typeof node === 'object' && 'props' in node)
    return textOf((node.props as { children?: ReactNode }).children);
  return '';
}

function CodeBlock({ children }: { children: ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="group/code relative my-4 overflow-hidden rounded-lg border border-border">
      <button
        type="button"
        aria-label={copied ? 'Copied' : 'Copy code'}
        onClick={() => {
          void navigator.clipboard.writeText(textOf(children).replace(/\n$/, '')).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
        className="absolute top-2 right-2 inline-flex h-6 items-center gap-1 rounded-sm bg-fg-on-dark/10 px-1.5 text-[11px] font-medium text-code-fg opacity-0 transition-opacity group-hover/code:opacity-100 hover:bg-fg-on-dark/20 focus-visible:opacity-100"
      >
        {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
      <pre className="m-0!">{children}</pre>
    </div>
  );
}

function openExternal(href: string) {
  void (isTauri() ? openUrl(href) : window.open(href, '_blank', 'noopener'));
}

/**
 * Markdown for answers and notes: GFM tables, code blocks with a copy button, external links
 * opened in the browser, and (when `sourceCount` > 0) inline citation markers.
 */
export function Markdown({
  text,
  sourceCount = 0,
  onCite,
  onCiteHover,
  streaming = false,
  className,
}: {
  text: string;
  sourceCount?: number;
  onCite?: (n: number) => void;
  onCiteHover?: (n: number | null) => void;
  /** Shows a blinking cursor after the last block. */
  streaming?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('prose-chat', streaming && 'is-streaming', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          a: ({ href, children }) => {
            if (href?.startsWith('#cite-')) {
              const n = Number(href.slice(6));
              return <CitationMarker n={n} onActivate={onCite} onHover={onCiteHover} />;
            }
            return (
              <a
                href={href}
                onClick={(e) => {
                  e.preventDefault();
                  if (href) openExternal(href);
                }}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {sourceCount > 0 ? linkCitations(text, sourceCount) : text}
      </ReactMarkdown>
    </div>
  );
}
