import { MessageSquareText, Plus } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { ReadOnlyBanner } from '@/components/ReadOnlyBanner';
import { RoleBadge, type RoleKind } from '@/components/RoleBadge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { initials, relativeTime } from '@/lib/format';
import type { Project } from '@/lib/session';
import { ProjectInfo } from '../04-project-notes/ProjectInfo';
import type { Chat } from './chatApi';

export function ProjectPage({
  project,
  tab,
  chats,
  names,
  role,
  canStartChat,
  onTab,
  onOpenChat,
  onNewChat,
}: {
  project: Project;
  tab: 'chats' | 'info';
  chats: Chat[];
  names: Map<string, string>;
  role?: RoleKind;
  canStartChat: boolean;
  onTab: (t: 'chats' | 'info') => void;
  onOpenChat: (id: string) => void;
  onNewChat: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <PageHeader
        eyebrow={
          <>
            {project.semester.name}
            {project.client_name && <> · {project.client_name}</>}
          </>
        }
        title={project.name}
        badges={role && <RoleBadge role={role} />}
        description={project.description}
        actions={
          canStartChat && (
            // Gold goes to the tab's main action: here on Chats, "Add note" on Project info.
            <Button variant={tab === 'chats' ? 'primary' : 'secondary'} onClick={onNewChat}>
              <Plus /> New chat in this project
            </Button>
          )
        }
      >
        <Tabs value={tab} onValueChange={(v) => onTab(v as 'chats' | 'info')}>
          <TabsList variant="line" className="-mb-px">
            <TabsTrigger value="chats">
              Chats <span className="text-xs font-normal text-muted">{chats.length}</span>
            </TabsTrigger>
            <TabsTrigger value="info">Project info</TabsTrigger>
          </TabsList>
        </Tabs>
      </PageHeader>
      {role === 'readonly' && (
        <ReadOnlyBanner>
          You can browse this project because you lead a project this semester. Only its team can
          add chats or notes.
        </ReadOnlyBanner>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'info' ? (
          <ProjectInfo key={project.id} project={project} />
        ) : chats.length === 0 ? (
          <EmptyState
            icon={MessageSquareText}
            title="No chats in this project yet"
            description="Chats filed here are shared with the project team, and the assistant uses them to answer later questions."
            action={
              canStartChat && (
                <Button variant="primary" onClick={onNewChat}>
                  <Plus /> Start the first chat
                </Button>
              )
            }
          />
        ) : (
          <ul className="mx-auto max-w-3xl px-6 py-4">
            {chats.map((c) => {
              const owner = names.get(c.owner_id);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onOpenChat(c.id)}
                    className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-hover"
                  >
                    <MessageSquareText className="size-4 shrink-0 text-muted" aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.title}</span>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
                      <Avatar className="size-5">
                        <AvatarFallback className="bg-subtle text-[9px] font-semibold">
                          {owner ? initials(owner) : '…'}
                        </AvatarFallback>
                      </Avatar>
                      {owner ?? '…'}
                      <span aria-hidden>·</span>
                      <time dateTime={c.updated_at} title={new Date(c.updated_at).toLocaleString()}>
                        {relativeTime(c.updated_at)}
                      </time>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
