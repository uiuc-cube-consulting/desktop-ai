import { useState } from 'react';
import { useSession } from '@/lib/session';
import { Button, roleLabel } from '@/lib/ui';
import type { ProjectGroup, SemesterGroup, SidebarChat, SidebarModel } from './sidebarModel';

export type Selection =
  | { kind: 'chat'; chatId: string }
  | { kind: 'project'; projectId: string }
  | { kind: 'settings' }
  | null;

function ChatLink({
  c,
  selected,
  mine,
  onSelect,
}: {
  c: SidebarChat;
  selected: boolean;
  mine: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`block w-full truncate rounded px-2 py-1 text-left text-[13px] ${selected ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/10'}`}
      title={c.title}
    >
      {!mine && <span className="mr-1 text-slate-500">·</span>}
      {c.title}
    </button>
  );
}

function ProjectBlock({
  g,
  selection,
  userId,
  role,
  onSelect,
  defaultOpen,
}: {
  g: ProjectGroup;
  selection: Selection;
  userId: string;
  role?: string;
  onSelect: (s: Selection) => void;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const selectedProject = selection?.kind === 'project' && selection.projectId === g.project.id;
  return (
    <div className="mb-1">
      <div className={`flex items-center rounded ${selectedProject ? 'bg-white/15' : ''}`}>
        <button
          type="button"
          className="px-1 text-xs text-slate-400"
          onClick={() => setOpen(!open)}
          aria-label="Toggle"
        >
          {open ? '▾' : '▸'}
        </button>
        <button
          type="button"
          className="flex-1 truncate py-1 text-left text-sm font-medium text-slate-100 hover:underline"
          onClick={() => onSelect({ kind: 'project', projectId: g.project.id })}
        >
          {g.project.name}
        </button>
        {role && (
          <span className="mr-1 rounded bg-white/10 px-1 text-[10px] text-slate-300">
            {roleLabel(role)}
          </span>
        )}
      </div>
      {open && (
        <div className="ml-4">
          {g.chats.length === 0 && (
            <div className="px-2 py-1 text-xs text-slate-500">No chats yet</div>
          )}
          {g.chats.slice(0, 50).map((c) => (
            <ChatLink
              key={c.id}
              c={c}
              mine={c.owner_id === userId}
              selected={selection?.kind === 'chat' && selection.chatId === c.id}
              onSelect={() => onSelect({ kind: 'chat', chatId: c.id })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SemesterBlocks({
  groups,
  selection,
  userId,
  roles,
  onSelect,
  openCurrent,
}: {
  groups: SemesterGroup[];
  selection: Selection;
  userId: string;
  roles: Map<string, string>;
  onSelect: (s: Selection) => void;
  openCurrent: boolean;
}) {
  return (
    <>
      {groups.map((s) => (
        <div key={s.semesterId} className="mb-2">
          <div className="px-2 py-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
            {s.semesterName}
            {s.isCurrent && ' · current'}
          </div>
          {s.projects.map((g) => (
            <ProjectBlock
              key={g.project.id}
              g={g}
              selection={selection}
              userId={userId}
              role={roles.get(g.project.id)}
              onSelect={onSelect}
              defaultOpen={openCurrent && s.isCurrent}
            />
          ))}
        </div>
      ))}
    </>
  );
}

export function Sidebar({
  model,
  selection,
  onSelect,
  onNewChat,
}: {
  model: SidebarModel;
  selection: Selection;
  onSelect: (s: Selection) => void;
  onNewChat: () => void;
}) {
  const { profile, session, memberships, access } = useSession();
  const [browseOpen, setBrowseOpen] = useState(false);
  const userId = session?.user.id ?? '';
  const roles = new Map(memberships.map((m) => [m.projectId, m.role]));

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col bg-cube-navy text-white">
      <div className="flex items-center justify-between px-4 py-3">
        <span className="font-bold tracking-tight">
          CUBE <span className="text-cube-orange">AI</span>
        </span>
        <Button variant="primary" className="!bg-cube-orange !text-cube-navy" onClick={onNewChat}>
          + New chat
        </Button>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 pb-4">
        <div className="px-2 pt-2 pb-1 text-xs font-semibold text-slate-300">My projects</div>
        {model.mine.length === 0 && (
          <div className="px-2 py-1 text-xs text-slate-400">
            You’re not on a project yet. Ask an exec to add you.
          </div>
        )}
        <SemesterBlocks
          groups={model.mine}
          selection={selection}
          userId={userId}
          roles={roles}
          onSelect={onSelect}
          openCurrent
        />

        {access.isExec && (
          <div className="mt-3">
            <div className="px-2 pb-1 text-xs font-semibold text-slate-300">Cross-project</div>
            {model.crossProject.length === 0 && (
              <div className="px-2 py-1 text-xs text-slate-500">None yet</div>
            )}
            {model.crossProject.map((c) => (
              <ChatLink
                key={c.id}
                c={c}
                mine={c.owner_id === userId}
                selected={selection?.kind === 'chat' && selection.chatId === c.id}
                onSelect={() => onSelect({ kind: 'chat', chatId: c.id })}
              />
            ))}
          </div>
        )}

        {access.canBrowseAll && (
          <div className="mt-3">
            <button
              type="button"
              className="px-2 pb-1 text-xs font-semibold text-slate-300 hover:text-white"
              onClick={() => setBrowseOpen(!browseOpen)}
            >
              {browseOpen ? '▾' : '▸'} Browse all projects {access.isExec ? '' : '(read only)'}
            </button>
            {browseOpen && (
              <SemesterBlocks
                groups={model.browse}
                selection={selection}
                userId={userId}
                roles={roles}
                onSelect={onSelect}
                openCurrent={false}
              />
            )}
          </div>
        )}
      </nav>
      <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-xs text-slate-300">
        <span className="truncate">
          {profile?.full_name || profile?.email}
          {access.isExec && ' · Exec'}
        </span>
        <button
          type="button"
          className="hover:text-white"
          onClick={() => onSelect({ kind: 'settings' })}
        >
          Settings
        </button>
      </div>
    </aside>
  );
}
