import { useState } from 'react';
import { Markdown } from '@/components/Markdown';
import { MessageBubble } from '@/components/MessageBubble';
import { PastedTextChip } from '@/components/PastedTextChip';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import type { FileAttachment } from '@/lib/pastedText';
import type { FileContext } from '@/features/31-chat-attachments/fileAttachments';
import { AttachmentChip } from '@/features/31-chat-attachments/AttachmentChip';
import type { Source } from '@/lib/types';
import { SourceCards, sourceCardId, type SourceNav } from '../02-rag/SourceCards';
import type { Message } from './chatApi';

export { linkCitations } from '@/components/Markdown';

function AssistantBlock({
  scope,
  text,
  sources,
  model,
  nav,
  projectNames,
  streaming = false,
  footer,
}: {
  scope: string;
  text: string;
  sources: Source[];
  model?: string | null;
  nav: SourceNav;
  projectNames?: ReadonlyMap<string, string>;
  streaming?: boolean;
  footer?: React.ReactNode;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  return (
    <article aria-label="Assistant answer">
      <div className="mb-1.5 flex items-center gap-1.5 text-xs">
        <span aria-hidden className="inline-block size-2 rounded-[2px] bg-gold" />
        <span className="font-semibold">CUBE AI</span>
        {model && <span className="font-mono text-[11px] text-muted">{model}</span>}
      </div>
      <Markdown
        text={text}
        sourceCount={sources.length}
        streaming={streaming}
        onCiteHover={setHovered}
        onCite={(n) => {
          setPinned(n);
          document
            .getElementById(sourceCardId(scope, n))
            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }}
      />
      <SourceCards
        sources={sources}
        scope={scope}
        highlighted={hovered ?? pinned}
        nav={nav}
        projectNames={projectNames}
      />
      {footer}
    </article>
  );
}

export function MessageList({
  messages,
  streamText,
  streamSources,
  searching,
  answering,
  searchingLabel,
  chatModel,
  nav,
  projectNames,
  sessionFiles,
  lastAssistantFooter,
}: {
  messages: Message[];
  streamText: string;
  streamSources: Source[];
  searching: boolean;
  /** Sources found, waiting for the model's first token. */
  answering: boolean;
  /** e.g. "Acme Retail chats, notes and Drive folder" */
  searchingLabel: string;
  chatModel: string;
  nav: SourceNav;
  /** Set only for cross-project chats, so source cards can name their project. */
  projectNames?: ReadonlyMap<string, string>;
  /** File texts available in this session (from useChat). Used to render "not on this laptop". */
  sessionFiles?: FileContext[];
  lastAssistantFooter?: React.ReactNode;
}) {
  const lastAssistant = messages.map((m) => m.role).lastIndexOf('assistant');
  const hasSessionText = (a: FileAttachment) =>
    (sessionFiles ?? []).some((fc) => fc.name === a.name && fc.size === a.size);

  return (
    <div className="mx-auto max-w-[768px] space-y-8 px-6 py-8">
      {messages.map((m, i) =>
        m.role === 'user' ? (
          <MessageBubble
            key={m.id}
            text={m.content}
            attachments={
              m.attachments.length > 0 &&
              m.attachments.map((a, j) =>
                a.kind === 'pasted_text' ? (
                  <PastedTextChip
                    key={j}
                    text={a.text}
                    index={m.attachments.length > 1 ? j + 1 : undefined}
                  />
                ) : (
                  <AttachmentChip
                    key={j}
                    name={a.name}
                    mime={a.mime}
                    size={a.size}
                    unavailable={!hasSessionText(a)}
                  />
                ),
              )
            }
          />
        ) : (
          <AssistantBlock
            key={m.id}
            scope={m.id}
            text={m.content}
            sources={m.sources}
            model={m.model}
            nav={nav}
            projectNames={projectNames}
            footer={
              i === lastAssistant && !streamText && !searching ? lastAssistantFooter : undefined
            }
          />
        ),
      )}
      {searching && (
        <div className="space-y-3" aria-live="polite">
          <Spinner label={`Searching ${searchingLabel}…`} />
          <Skeleton className="h-3.5 w-11/12" />
          <Skeleton className="h-3.5 w-3/4" />
        </div>
      )}
      {answering && !streamText && (
        <div aria-live="polite">
          <Spinner label={`Writing an answer with ${chatModel} on this laptop…`} />
        </div>
      )}
      {streamText && (
        <AssistantBlock
          scope="streaming"
          text={streamText}
          sources={streamSources}
          model={chatModel}
          nav={nav}
          projectNames={projectNames}
          streaming
        />
      )}
    </div>
  );
}
