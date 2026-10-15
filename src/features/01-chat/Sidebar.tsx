import {
  ChevronRight,
  Eye,
  Globe,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Logo, LogoMark } from '@/components/Logo';
import { RoleBadge, type RoleKind } from '@/components/RoleBadge';
import { StatusPill, type LocalModelState } from '@/components/StatusPill';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { initials } from '@/lib/format';
import { useSession } from '@/lib/session';
import { cn } from '@/lib/utils';
import type { ProjectGroup, SemesterGroup, SidebarChat, SidebarModel } from './sidebarModel';

export type Selection =
  | { kind: 'chat'; chatId: string }
  | { kind: 'project'; projectId: string }
  | { kind: 'settings' }
  | { kind: 'admin' }
  | null;

export interface SidebarStatus {
  state: LocalModelState;
  model: string;
  progress?: number | null;
  onFix: () => void;
}

const COLLAPSE_KEY = 'cube.sidebar.collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Active rows get a gold bar on the left and a white ground. */
const activeRow =
  'bg-surface font-medium text-fg shadow-[0_0_0_1px_var(--border)] before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-gold';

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
      aria-current={selected ? 'page' : undefined}
      title={mine ? c.title : `${c.title} (a teammate’s chat)`}
      className={cn(
        'relative block h-7 w-full truncate rounded-md pr-2 pl-3 text-left text-ui transition-colors',
        selected ? activeRow : 'hover:bg-subtle-hover',
        !selected && (mine ? 'text-fg' : 'text-muted'),
      )}
    >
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
  role?: RoleKind;
  onSelect: (s: Selection) => void;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const selectedProject = selection?.kind === 'project' && selection.projectId === g.project.id;
  return (
    <div className="mb-0.5">
      <div
        className={cn(
          'group relative flex h-8 items-center gap-0.5 rounded-md pr-1.5 transition-colors',
          selectedProject ? activeRow : 'hover:bg-subtle-hover',
        )}
      >
        <button
          type="button"
          className="flex size-6 shrink-0 items-center justify-center rounded-sm text-muted hover:text-fg"
          onClick={() => setOpen(!open)}
          aria-label={open ? `Collapse ${g.project.name}` : `Expand ${g.project.name}`}
          aria-expanded={open}
        >
          <ChevronRight className={cn('size-3.5 transition-transform', open && 'rotate-90')} />
        </button>
        <button
          type="button"
          className="min-w-0 flex-1 truncate text-left text-ui font-semibold"
          title={g.project.name}
          onClick={() => onSelect({ kind: 'project', projectId: g.project.id })}
        >
          {g.project.name}
        </button>
        {role && <RoleBadge role={role} />}
      </div>
      {open && (
        <div className="mt-0.5 mb-1 ml-3 border-l border-border pl-1.5">
          {g.chats.length === 0 && <div className="py-1 pl-3 text-xs text-muted">No chats yet</div>}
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
  roleFor,
  onSelect,
  openCurrent,
}: {
  groups: SemesterGroup[];
  selection: Selection;
  userId: string;
  roleFor: (projectId: string) => RoleKind | undefined;
  onSelect: (s: Selection) => void;
  openCurrent: boolean;
}) {
  return (
    <>
      {groups.map((s) => (
        <div key={s.semesterId} className="mb-2">
          <div className="flex h-6 items-center gap-1.5 px-2 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
            {s.semesterName}
            {s.isCurrent && (
              <span className="rounded-sm bg-gold-tint px-1 text-[10px] tracking-normal text-gold-text normal-case">
                Current
              </span>
            )}
          </div>
          {s.projects.map((g) => (
            <ProjectBlock
              key={g.project.id}
              g={g}
              selection={selection}
              userId={userId}
              role={roleFor(g.project.id)}
              onSelect={onSelect}
              defaultOpen={openCurrent && s.isCurrent}
            />
          ))}
        </div>
      ))}
    </>
  );
}

function SectionLabel({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex h-7 items-center gap-1.5 px-2 text-xs font-semibold text-fg">
      {icon}
      {children}
    </div>
  );
}

function UserMenu({
  collapsed,
  onSettings,
  onAdmin,
}: {
  collapsed: boolean;
  onSettings: () => void;
  onAdmin: () => void;
}) {
  const { profile, access, signOut } = useSession();
  const name = profile?.full_name || profile?.email || 'Signed in';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'flex min-w-0 items-center gap-2 rounded-md p-1 text-left transition-colors hover:bg-subtle-hover',
            !collapsed && 'flex-1',
          )}
          aria-label="Account menu"
        >
          <Avatar className="size-7">
            <AvatarFallback className="bg-fg text-[11px] font-semibold text-background">
              {initials(name)}
            </AvatarFallback>
          </Avatar>
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-ui font-semibold">{name}</span>
              <span className="block truncate text-[11px] text-muted">
                {access.isExec ? 'Exec' : access.isLead ? 'Project lead' : 'Consultant'}
              </span>
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="truncate text-ui font-semibold">{name}</div>
          <div className="truncate text-xs text-muted">{profile?.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onSettings}>
          <Settings /> Settings
        </DropdownMenuItem>
        {access.isExec && (
          <DropdownMenuItem onSelect={onAdmin}>
            <ShieldCheck /> Admin
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function IconTip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

export function Sidebar({
  model,
  selection,
  onSelect,
  onNewChat,
  status,
}: {
  model: SidebarModel;
  selection: Selection;
  onSelect: (s: Selection) => void;
  onNewChat: () => void;
  status: SidebarStatus;
}) {
  const { session, memberships, access } = useSession();
  const [browseOpen, setBrowseOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const userId = session?.user.id ?? '';
  const roles = new Map(memberships.map((m) => [m.projectId, m.role]));
  const roleFor = (id: string): RoleKind | undefined =>
    roles.get(id) ?? (access.isExec ? 'exec' : undefined);
  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      } catch {
        /* per-viewer convenience only */
      }
      return !c;
    });
  };
  const openSettings = () => onSelect({ kind: 'settings' });
  const openAdmin = () => onSelect({ kind: 'admin' });

  if (collapsed) {
    return (
      <aside className="flex h-full w-14 shrink-0 flex-col items-center gap-2 border-r border-border bg-subtle py-3">
        <LogoMark className="mb-1" />
        <IconTip label="Expand sidebar">
          <Button variant="ghost" size="icon" onClick={toggle} aria-label="Expand sidebar">
            <PanelLeftOpen />
          </Button>
        </IconTip>
        <IconTip label="New chat">
          <Button size="icon" onClick={onNewChat} aria-label="New chat">
            <Plus />
          </Button>
        </IconTip>
        <div className="flex-1" />
        <StatusPill compact {...status} />
        {access.isExec && (
          <IconTip label="Admin">
            <Button variant="ghost" size="icon" onClick={openAdmin} aria-label="Admin">
              <ShieldCheck />
            </Button>
          </IconTip>
        )}
        <IconTip label="Settings">
          <Button variant="ghost" size="icon" onClick={openSettings} aria-label="Settings">
            <Settings />
          </Button>
        </IconTip>
        <UserMenu collapsed onSettings={openSettings} onAdmin={openAdmin} />
      </aside>
    );
  }

  return (
    <aside className="flex h-full w-[280px] shrink-0 flex-col border-r border-border bg-subtle">
      <div className="flex h-12 items-center justify-between pr-2 pl-4">
        <Logo />
        <IconTip label="Collapse sidebar">
          <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label="Collapse sidebar">
            <PanelLeftClose />
          </Button>
        </IconTip>
      </div>
      <div className="px-3 pb-2">
        <Button className="w-full justify-start" onClick={onNewChat}>
          <Plus /> New chat
        </Button>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <nav className="px-2 pt-1 pb-4" aria-label="Projects and chats">
          <SectionLabel>My projects</SectionLabel>
          {model.mine.length === 0 && (
            <div className="px-2 py-1 text-xs leading-relaxed text-muted">
              {access.isExec
                ? 'You’re not on a project team. Every project is under Browse all projects.'
                : 'You’re not on a project yet. Ask an exec to add you.'}
            </div>
          )}
          <SemesterBlocks
            groups={model.mine}
            selection={selection}
            userId={userId}
            roleFor={roleFor}
            onSelect={onSelect}
            openCurrent
          />

          {access.isExec && (
            <div className="mt-3">
              <SectionLabel icon={<Globe className="size-3.5 text-brand" />}>
                Cross-project
              </SectionLabel>
              {model.crossProject.length === 0 && (
                <div className="px-2 py-1 text-xs text-muted">None yet</div>
              )}
              <div className="ml-3 border-l border-border pl-1.5">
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
            </div>
          )}

          {access.canBrowseAll && (
            <div className="mt-3">
              <button
                type="button"
                className="flex h-7 w-full items-center gap-1.5 rounded-md px-2 text-xs font-semibold hover:bg-subtle-hover"
                onClick={() => setBrowseOpen(!browseOpen)}
                aria-expanded={browseOpen}
              >
                <Eye className="size-3.5 text-muted" />
                Browse all projects
                {!access.isExec && (
                  <Badge variant="outline" className="ml-auto">
                    Read only
                  </Badge>
                )}
                <ChevronRight
                  className={cn(
                    'size-3.5 text-muted transition-transform',
                    access.isExec && 'ml-auto',
                    browseOpen && 'rotate-90',
                  )}
                />
              </button>
              {browseOpen && (
                <div className="mt-1">
                  <SemesterBlocks
                    groups={model.browse}
                    selection={selection}
                    userId={userId}
                    roleFor={roleFor}
                    onSelect={onSelect}
                    openCurrent={false}
                  />
                  {model.browse.length === 0 && (
                    <div className="px-2 py-1 text-xs text-muted">No other projects.</div>
                  )}
                </div>
              )}
            </div>
          )}
        </nav>
      </ScrollArea>
      <div className="space-y-2 border-t border-border p-2">
        <StatusPill {...status} className="w-full" />
        {access.isExec && (
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              'w-full justify-start',
              selection?.kind === 'admin' && 'bg-subtle-hover text-fg',
            )}
            onClick={openAdmin}
            aria-current={selection?.kind === 'admin' ? 'page' : undefined}
          >
            <ShieldCheck /> Admin
          </Button>
        )}
        <UserMenu collapsed={false} onSettings={openSettings} onAdmin={openAdmin} />
      </div>
    </aside>
  );
}
