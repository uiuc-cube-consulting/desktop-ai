import { openUrl } from '@tauri-apps/plugin-opener';
import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { isTauri } from '@/lib/http';
import type { Source } from '@/lib/types';
import { SourceCards, type SourceNav } from '../02-rag/SourceCards';
import type { Message } from './chatApi';

/** Turn [1] into a link we can intercept, so citations highlight their source card. */
export function linkCitations(text: string, sourceCount: number): string {
  return text.replace(/\[(\d{1,2})\](?![(:])/g, (_whole, n: string) =>
    Number(n) >= 1 && Number(n) <= sourceCount ? `[[${n}]](#cite-${n})` : '',
  );
}

function Markdown({
  text,
  sourceCount,
  onCite,
}: {
  text: string;
  sourceCount: number;
  onCite: (n: number) => void;
}) {
  return (
    <div className="prose-chat">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            if (href?.startsWith('#cite-')) {
              const n = Number(href.slice(6));
              return (
                <button
                  type="button"
                  className="mx-0.5 rounded bg-cube-orange/15 px-1 text-xs font-semibold text-cube-navy hover:bg-cube-orange/30"
                  onClick={() => onCite(n)}
                >
                  {n}
                </button>
              );
            }
            return (
              <a
                href={href}
                className="text-blue-700 underline"
                onClick={(e) => {
                  e.preventDefault();
                  if (href)
                    void (isTauri() ? openUrl(href) : window.open(href, '_blank', 'noopener'));
                }}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {linkCitations(text, sourceCount)}
      </ReactMarkdown>
    </div>
  );
}

function AssistantBlock({
  text,
  sources,
  nav,
  footer,
}: {
  text: string;
  sources: Source[];
  nav: SourceNav;
  footer?: React.ReactNode;
}) {
  const [highlight, setHighlight] = useState<number | null>(null);
  return (
    <div>
      <Markdown
        text={text}
        sourceCount={sources.length}
        onCite={(n) => {
          setHighlight(n);
          document
            .getElementById(`cite-${n}`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }}
      />
      <SourceCards sources={sources} highlighted={highlight} nav={nav} />
      {footer}
    </div>
  );
}

export function MessageList({
  messages,
  streamText,
  streamSources,
  searching,
  nav,
  lastAssistantFooter,
}: {
  messages: Message[];
  streamText: string;
  streamSources: Source[];
  searching: boolean;
  nav: SourceNav;
  lastAssistantFooter?: React.ReactNode;
}) {
  const lastAssistant = messages.map((m) => m.role).lastIndexOf('assistant');
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-6">
      {messages.map((m, i) =>
        m.role === 'user' ? (
          <div key={m.id} className="flex justify-end">
            <div className="max-w-[85%] whitespace-pre-wrap rounded-lg bg-cube-navy px-4 py-2 text-sm text-white">
              {m.content}
            </div>
          </div>
        ) : (
          <div key={m.id} className="text-sm leading-relaxed">
            <AssistantBlock
              text={m.content}
              sources={m.sources}
              nav={nav}
              footer={
                i === lastAssistant && !streamText && !searching ? lastAssistantFooter : undefined
              }
            />
          </div>
        ),
      )}
      {searching && (
        <div className="text-sm text-slate-500">Searching project chats, notes and Drive…</div>
      )}
      {streamText && (
        <div className="text-sm leading-relaxed">
          <AssistantBlock text={streamText} sources={streamSources} nav={nav} />
        </div>
      )}
    </div>
  );
}
