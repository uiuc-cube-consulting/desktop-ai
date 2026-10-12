import { useState } from 'react';
import { useSession, type Project } from '@/lib/session';
import { Button, ErrorNote, Spinner } from '@/lib/ui';
import { signInWithGoogle } from '../06-setup-and-models/SignIn';
import type { SourceNav } from '../02-rag/SourceCards';
import { deleteChat, renameChat, type Chat } from './chatApi';
import { Composer } from './Composer';
import { MessageList } from './MessageList';
import { useChat } from './useChat';

export function ChatView({
  chat,
  draftProjectId,
  project,
  chatModel,
  ownerName,
  nav,
  onChatCreated,
  onChatChanged,
  onDeleted,
}: {
  chat: Chat | null;
  draftProjectId?: string | null;
  project: Project | null;
  chatModel: string;
  ownerName?: string;
  nav: SourceNav;
  onChatCreated: (c: Chat) => void;
  onChatChanged: () => void;
  onDeleted: () => void;
}) {
  const { session, access } = useSession();
  const c = useChat({ chat, draftProjectId, project, chatModel, onChatCreated, onChatChanged });
  const [renaming, setRenaming] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const isOwner = !chat || chat.owner_id === session?.user.id;
  const busy = c.phase !== 'idle';
  const projectId = chat ? chat.project_id : (draftProjectId ?? null);

  const header = (
    <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3">
      <div className="min-w-0">
        {renaming !== null ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chat || !renaming.trim()) return;
              void renameChat(chat.id, renaming.trim())
                .then(() => {
                  setRenaming(null);
                  onChatChanged();
                })
                .catch((err) => setActionError(String(err)));
            }}
          >
            <input
              autoFocus
              className="rounded border px-2 py-1 text-sm"
              value={renaming}
              onChange={(e) => setRenaming(e.target.value)}
              onBlur={() => setRenaming(null)}
            />
          </form>
        ) : (
          <h1 className="truncate font-semibold">{chat?.title ?? 'New chat'}</h1>
        )}
        <div className="text-xs text-slate-500">
          {project ? (
            <button
              type="button"
              className="hover:underline"
              onClick={() => nav.openProjectInfo(project.id)}
            >
              {project.semester.name} · {project.name}
            </button>
          ) : (
            'Cross-project (execs only)'
          )}
          {!isOwner && ownerName && <> · by {ownerName} · read only</>}
        </div>
      </div>
      {chat && isOwner && (
        <div className="flex gap-1">
          <Button variant="ghost" onClick={() => setRenaming(chat.title)}>
            Rename
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              if (!confirm('Delete this chat for everyone on the project? This can’t be undone.'))
                return;
              void deleteChat(chat.id).then(onDeleted, (err) => setActionError(String(err)));
            }}
          >
            Delete
          </Button>
        </div>
      )}
    </div>
  );

  const empty = !c.loading && c.messages.length === 0 && !busy;

  return (
    <div className="flex h-full flex-col">
      {header}
      <div className="flex-1 overflow-y-auto">
        {c.loading && (
          <div className="p-6">
            <Spinner label="Loading chat…" />
          </div>
        )}
        {empty && (
          <div className="mx-auto max-w-xl px-6 py-16 text-center text-sm text-slate-500">
            <p className="text-base font-medium text-slate-700">
              Ask anything about {project ? project.name : 'any project'}.
            </p>
            <p className="mt-2">
              Answers draw on this project’s notes, earlier chats
              {project?.drive_folder_id ? ' and its Google Drive folder' : ''}, with numbered
              sources. Type <kbd className="rounded border px-1">/</kbd> for templates.
            </p>
          </div>
        )}
        <MessageList
          messages={c.messages}
          streamText={c.streamText}
          streamSources={c.streamSources}
          searching={c.phase === 'searching'}
          nav={nav}
          lastAssistantFooter={
            isOwner && (
              <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
                <button
                  type="button"
                  className="hover:text-slate-800"
                  onClick={() => void c.regenerate()}
                >
                  ↻ Regenerate
                </button>
                {c.tokensPerSecond && <span>{c.tokensPerSecond.toFixed(1)} tokens/s</span>}
              </div>
            )
          }
        />
        <div className="mx-auto max-w-3xl space-y-2 px-6 pb-4">
          {c.warnings.map((w) => (
            <div
              key={w}
              className="flex items-center justify-between rounded-md bg-amber-50 p-2 text-xs text-amber-800"
            >
              <span>{w}</span>
              {c.driveAuthExpired && (
                <Button
                  onClick={() => void signInWithGoogle().catch((e) => setActionError(String(e)))}
                >
                  Reconnect Google
                </Button>
              )}
            </div>
          ))}
          {c.error && (
            <ErrorNote>
              {c.error.includes('Failed to fetch') || c.error.includes('Chat failed')
                ? `${c.error}. Is Ollama running?`
                : c.error}
            </ErrorNote>
          )}
          {actionError && <ErrorNote>{actionError}</ErrorNote>}
        </div>
      </div>
      {isOwner ? (
        <Composer
          busy={busy}
          projectId={projectId}
          disabled={!chat && !draftProjectId && !access.canCreateCrossProjectChat}
          onSend={(t) => void c.send(t)}
          onStop={c.stop}
        />
      ) : (
        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3 text-center text-xs text-slate-500">
          You’re browsing someone else’s chat (read only).
        </div>
      )}
    </div>
  );
}
