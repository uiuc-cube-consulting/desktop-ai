import { MoreHorizontal, Pencil, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState, Notice } from '@/components/ErrorState';
import {
  ProjectScopeHeader,
  scopeDescription,
  type ScopeProject,
} from '@/components/ProjectScopeHeader';
import { ReadOnlyBanner } from '@/components/ReadOnlyBanner';
import type { RoleKind } from '@/components/RoleBadge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { describeError } from '@/lib/format';
import { useSession, type Project } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { signInWithGoogle } from '../06-setup-and-models/SignIn';
import type { SourceNav } from '../02-rag/SourceCards';
import { AnswerFeedback } from '../23-answer-feedback/AnswerFeedback';
import { bindFeedbackApi } from '../23-answer-feedback/useMessageFeedback';
import { deleteChat, renameChat, type Chat } from './chatApi';
import { Composer } from './Composer';
import { MessageList } from './MessageList';
import { useFollowBottom } from './useFollowBottom';
import { useChat } from './useChat';

// Thumbs up / down (#13) talk to Supabase; row-level security decides who may rate.
const feedbackApi = bindFeedbackApi(supabase);

function LoadingMessages() {
  return (
    <div className="mx-auto max-w-[768px] space-y-8 px-6 py-8" aria-label="Loading chat">
      <div className="flex justify-end">
        <Skeleton className="h-10 w-2/3 rounded-xl" />
      </div>
      <div className="space-y-2.5">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-11/12" />
        <Skeleton className="h-3.5 w-2/3" />
      </div>
    </div>
  );
}

export function ChatView({
  chat,
  draftProjectId,
  project,
  role,
  chatModel,
  ollamaDown = false,
  ownerName,
  nav,
  onChatCreated,
  onChatChanged,
  onDeleted,
}: {
  chat: Chat | null;
  draftProjectId?: string | null;
  project: Project | null;
  /** The viewer's role on this chat's project (Exec for cross-project chats). */
  role?: RoleKind;
  chatModel: string;
  ollamaDown?: boolean;
  ownerName?: string;
  nav: SourceNav;
  onChatCreated: (c: Chat) => void;
  onChatChanged: () => void;
  onDeleted: () => void;
}) {
  const { session, access, projects } = useSession();
  const c = useChat({ chat, draftProjectId, project, chatModel, onChatCreated, onChatChanged });
  const scrollRef = useRef<HTMLDivElement>(null);
  // Follow a streaming answer if you're at the bottom; jump down when you send a message (or a
  // chat loads). Keyed on user messages, so a finished answer never yanks you back down.
  useFollowBottom(
    scrollRef,
    `${c.messages.length}:${c.streamText.length}:${c.phase}`,
    c.messages.filter((m) => m.role === 'user').length,
  );
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const isOwner = !chat || chat.owner_id === session?.user.id;
  // The latest answer carries the footer (and so the 👍/👎); it can be rated by anyone who can
  // read this chat, not just its owner. The database enforces that.
  const latestAnswerId = [...c.messages].reverse().find((m) => m.role === 'assistant')?.id;
  const busy = c.phase !== 'idle';
  const projectId = chat ? chat.project_id : (draftProjectId ?? null);
  // Only cross-project chats (no single project) need cards to say which project a source is from.
  const projectNames = useMemo(
    () => (project ? undefined : new Map(projects.map((p) => [p.id, p.name]))),
    [project, projects],
  );
  const scope: ScopeProject | null = project
    ? {
        name: project.name,
        semesterName: project.semester.name,
        hasDriveFolder: Boolean(project.drive_folder_id),
      }
    : null;

  const title =
    renaming !== null ? (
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
        <Input
          autoFocus
          aria-label="Chat title"
          className="h-7 max-w-md text-sm font-semibold"
          value={renaming}
          onChange={(e) => setRenaming(e.target.value)}
          onBlur={() => setRenaming(null)}
          onKeyDown={(e) => e.key === 'Escape' && setRenaming(null)}
        />
      </form>
    ) : (
      (chat?.title ?? 'New chat')
    );

  const actions = chat && isOwner && (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Chat actions">
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => setRenaming(chat.title)}>
          <Pencil /> Rename
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
          <Trash2 /> Delete chat
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const empty = !c.loading && c.messages.length === 0 && !busy;
  const lastIsUser = c.messages.at(-1)?.role === 'user';
  const err = c.error ? describeError(c.error, ollamaDown) : null;

  return (
    <div className="flex h-full flex-col">
      <ProjectScopeHeader
        title={title}
        project={scope}
        role={role}
        onOpenProject={project ? () => nav.openProjectInfo(project.id) : undefined}
        actions={actions}
      />
      {!isOwner && (
        <ReadOnlyBanner>
          {ownerName ? `${ownerName}’s chat` : 'A teammate’s chat'}. Only the person who started a
          chat can continue it.
        </ReadOnlyBanner>
      )}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        {c.loading && <LoadingMessages />}
        {empty && (
          <EmptyState
            icon={Sparkles}
            title={`Ask anything about ${project ? project.name : 'any project'}`}
            description={
              <>
                Answers draw on {scopeDescription(scope)}, with numbered sources you can open. Type{' '}
                <kbd>/</kbd> for templates.
              </>
            }
          />
        )}
        <MessageList
          messages={c.messages}
          streamText={c.streamText}
          streamSources={c.streamSources}
          searching={c.phase === 'searching'}
          answering={c.phase === 'answering'}
          searchingLabel={scopeDescription(scope)}
          chatModel={chatModel}
          nav={nav}
          projectNames={projectNames}
          // Earlier answers can still be rated or changed, but their thumbs appear only on hover.
          olderAnswerFooter={(id) =>
            session && (
              <AnswerFeedback
                key={id}
                api={feedbackApi}
                userId={session.user.id}
                messageId={id}
                revealOnHover
              />
            )
          }
          lastAssistantFooter={
            latestAnswerId &&
            session && (
              // Everyone who can read the chat gets 👍/👎. Only the owner also gets Regenerate.
              <AnswerFeedback
                key={latestAnswerId}
                api={feedbackApi}
                userId={session.user.id}
                messageId={latestAnswerId}
              >
                {isOwner && (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted"
                      onClick={() => void c.regenerate()}
                    >
                      <RotateCcw /> Regenerate
                    </Button>
                    {c.tokensPerSecond && (
                      <span className="text-xs text-muted">
                        {c.tokensPerSecond.toFixed(1)} tokens/s on this laptop
                      </span>
                    )}
                  </>
                )}
              </AnswerFeedback>
            )
          }
        />
        {(c.warnings.length > 0 || err || actionError) && (
          <div className="mx-auto max-w-[768px] space-y-2 px-6 pb-6">
            {c.warnings.map((w) => (
              <Notice
                key={w}
                tone="warning"
                action={
                  c.driveAuthExpired && (
                    <Button
                      size="sm"
                      onClick={() =>
                        void signInWithGoogle().catch((e) => setActionError(String(e)))
                      }
                    >
                      Reconnect Google
                    </Button>
                  )
                }
              >
                {w}
              </Notice>
            ))}
            {err && (
              <ErrorState
                title={err.title}
                description={
                  err.kind === 'other' ? err.description : `${err.description} (${c.error})`
                }
                action={
                  isOwner &&
                  lastIsUser && (
                    <Button size="sm" onClick={() => void c.regenerate()}>
                      <RotateCcw /> Try again
                    </Button>
                  )
                }
              />
            )}
            {actionError && <ErrorState title="That didn’t work" description={actionError} />}
          </div>
        )}
      </div>
      {isOwner && (
        <Composer
          busy={busy}
          projectId={projectId}
          projectName={project?.name ?? null}
          disabled={!chat && !draftProjectId && !access.canCreateCrossProjectChat}
          onSend={(t, attachments) => void c.send(t, attachments)}
          onStop={c.stop}
        />
      )}
      {chat && (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="Delete this chat?"
          description="It will be deleted for everyone on the project. This can’t be undone."
          confirmLabel="Delete chat"
          onConfirm={() => deleteChat(chat.id).then(onDeleted, (e) => setActionError(String(e)))}
        />
      )}
    </div>
  );
}
