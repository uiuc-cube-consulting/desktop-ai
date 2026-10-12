import { useCallback, useEffect, useMemo, useState } from 'react';
import { defaultProjectForNewChat } from './lib/access';
import { isAppVersionSupported } from './lib/config';
import { SessionProvider, useSession, type Project } from './lib/session';
import { supabaseConfigured } from './lib/supabase';
import { Button, ErrorNote, Spinner } from './lib/ui';
import { APP_VERSION } from './lib/version';
import { listVisibleChats, ownerNames, type Chat } from './features/01-chat/chatApi';
import { ChatView } from './features/01-chat/ChatView';
import { NewChatPicker } from './features/01-chat/NewChatPicker';
import { Sidebar, type Selection } from './features/01-chat/Sidebar';
import { buildSidebar } from './features/01-chat/sidebarModel';
import { ProjectInfo } from './features/04-project-notes/ProjectInfo';
import { FirstRun } from './features/06-setup-and-models/FirstRun';
import { setupFlag } from './features/06-setup-and-models/modelManager';
import { SettingsPage } from './features/06-setup-and-models/SettingsPage';
import { useBackgroundModelSync } from './features/06-setup-and-models/useBackgroundModelSync';
import { checkForUpdate } from './features/06-setup-and-models/updater';

type View =
  | { kind: 'empty' }
  | { kind: 'chat'; chatId: string; key: string }
  | { kind: 'draft'; projectId: string | null; key: string }
  | { kind: 'project'; projectId: string; tab: 'chats' | 'info' }
  | { kind: 'settings' };

let draftCounter = 0;

function CenteredMessage({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="max-w-md space-y-3 text-center">
        <h1 className="text-xl font-semibold text-cube-navy">{title}</h1>
        {children}
      </div>
    </div>
  );
}

function ProjectPage({
  project,
  tab,
  chats,
  names,
  canStartChat,
  onTab,
  onOpenChat,
  onNewChat,
}: {
  project: Project;
  tab: 'chats' | 'info';
  chats: Chat[];
  names: Map<string, string>;
  canStartChat: boolean;
  onTab: (t: 'chats' | 'info') => void;
  onOpenChat: (id: string) => void;
  onNewChat: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-200 px-6 pt-3">
        <div>
          <h1 className="font-semibold">{project.name}</h1>
          <div className="flex gap-4 pt-2 text-sm">
            {(['chats', 'info'] as const).map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => onTab(t)}
                className={`border-b-2 pb-2 ${tab === t ? 'border-cube-orange font-medium' : 'border-transparent text-slate-500'}`}
              >
                {t === 'chats' ? 'Chats' : 'Project info'}
              </button>
            ))}
          </div>
        </div>
        {canStartChat && (
          <Button variant="primary" onClick={onNewChat}>
            New chat in this project
          </Button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto">
        {tab === 'info' ? (
          <ProjectInfo key={project.id} project={project} />
        ) : (
          <div className="mx-auto max-w-3xl divide-y divide-slate-100 p-6">
            {chats.length === 0 && (
              <p className="text-sm text-slate-500">No chats in this project yet.</p>
            )}
            {chats.map((c) => (
              <button
                type="button"
                key={c.id}
                onClick={() => onOpenChat(c.id)}
                className="block w-full py-3 text-left hover:bg-slate-50"
              >
                <div className="text-sm font-medium">{c.title}</div>
                <div className="text-xs text-slate-500">
                  {names.get(c.owner_id) ?? '…'} · {new Date(c.updated_at).toLocaleString()}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Main() {
  const s = useSession();
  const [chats, setChats] = useState<Chat[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [view, setView] = useState<View>({ kind: 'empty' });
  const [picker, setPicker] = useState(false);
  const [updateVersion, setUpdateVersion] = useState<string | null>(null);
  const sync = useBackgroundModelSync(s.config, true);

  const reloadChats = useCallback(async () => {
    const list = await listVisibleChats();
    setChats(list);
    setNames(await ownerNames([...new Set(list.map((c) => c.owner_id))]));
  }, []);

  useEffect(() => {
    // Initial load from Supabase (an external system); state is set after the awaits.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reloadChats();
    void checkForUpdate()
      .then((u) => setUpdateVersion(u?.version ?? null))
      .catch(() => undefined);
  }, [reloadChats]);

  const projectsById = useMemo(() => new Map(s.projects.map((p) => [p.id, p])), [s.projects]);
  const memberIds = useMemo(() => new Set(s.memberships.map((m) => m.projectId)), [s.memberships]);
  const sidebar = useMemo(
    () =>
      buildSidebar({
        projects: s.projects.map((p) => ({
          id: p.id,
          name: p.name,
          semesterId: p.semester_id,
          semesterName: p.semester.name,
          semesterStartsOn: p.semester.starts_on,
          isCurrent: p.semester.is_current,
        })),
        chats,
        memberProjectIds: memberIds,
        access: s.access,
      }),
    [s.projects, chats, memberIds, s.access],
  );

  const fileable = s.access.isExec
    ? s.projects
    : s.memberships.filter((m) => m.semesterIsCurrent).map((m) => m.project);

  const startDraft = (projectId: string | null) => {
    setPicker(false);
    setView({ kind: 'draft', projectId, key: `draft-${++draftCounter}` });
  };

  const newChat = () => {
    if (s.access.isExec) return setPicker(true);
    const recent = chats.filter((c) => c.owner_id === s.session?.user.id).map((c) => c.project_id!);
    const pid = defaultProjectForNewChat(s.memberships, recent);
    if (pid) startDraft(pid);
    else if (fileable.length > 0) setPicker(true);
    else alert('You’re not on a project this semester yet. Ask an exec to add you.');
  };

  const openChat = (chatId: string) => setView({ kind: 'chat', chatId, key: chatId });
  const nav = {
    openChat,
    openProjectInfo: (projectId: string) => setView({ kind: 'project', projectId, tab: 'info' }),
  };
  const onSelect = (sel: Selection) => {
    if (!sel) return setView({ kind: 'empty' });
    if (sel.kind === 'chat') openChat(sel.chatId);
    else if (sel.kind === 'project')
      setView({ kind: 'project', projectId: sel.projectId, tab: 'chats' });
    else setView({ kind: 'settings' });
  };

  const selection: Selection =
    view.kind === 'chat'
      ? { kind: 'chat', chatId: view.chatId }
      : view.kind === 'project'
        ? { kind: 'project', projectId: view.projectId }
        : view.kind === 'settings'
          ? { kind: 'settings' }
          : null;

  let content: React.ReactNode;
  if (view.kind === 'settings') {
    content = <SettingsPage chatModel={sync.chatModel} />;
  } else if (view.kind === 'project') {
    const project = projectsById.get(view.projectId);
    content = project ? (
      <ProjectPage
        project={project}
        tab={view.tab}
        chats={chats.filter((c) => c.project_id === project.id)}
        names={names}
        canStartChat={s.access.canFileChatIn(project.id)}
        onTab={(tab) => setView({ ...view, tab })}
        onOpenChat={openChat}
        onNewChat={() => startDraft(project.id)}
      />
    ) : (
      <CenteredMessage title="Project not found" />
    );
  } else if (view.kind === 'chat' || view.kind === 'draft') {
    const chat = view.kind === 'chat' ? (chats.find((c) => c.id === view.chatId) ?? null) : null;
    const projectId = chat ? chat.project_id : view.kind === 'draft' ? view.projectId : null;
    if (view.kind === 'chat' && !chat) {
      content = <CenteredMessage title="Loading chat…" />;
    } else {
      content = (
        <ChatView
          key={view.key}
          chat={chat}
          draftProjectId={view.kind === 'draft' ? view.projectId : undefined}
          project={projectId ? (projectsById.get(projectId) ?? null) : null}
          chatModel={sync.chatModel}
          ownerName={chat ? names.get(chat.owner_id) : undefined}
          nav={nav}
          onChatCreated={(c) => {
            setChats((cs) => [c, ...cs]);
            setView({ kind: 'chat', chatId: c.id, key: view.key });
          }}
          onChatChanged={() => void reloadChats()}
          onDeleted={() => {
            setView({ kind: 'empty' });
            void reloadChats();
          }}
        />
      );
    }
  } else {
    content = (
      <CenteredMessage title="Your private consulting assistant">
        <p className="text-sm text-slate-600">
          The model runs on this laptop, so prompts and client documents never go to an AI company.
          Chats are shared with your project team.
        </p>
        <Button variant="primary" onClick={newChat}>
          Start a new chat
        </Button>
      </CenteredMessage>
    );
  }

  return (
    <div className="flex h-full">
      <Sidebar model={sidebar} selection={selection} onSelect={onSelect} onNewChat={newChat} />
      <main className="flex min-w-0 flex-1 flex-col">
        {sync.pulling && (
          <div className="bg-amber-50 px-4 py-1 text-center text-xs text-amber-800">
            Downloading {sync.pulling.model} in the background
            {sync.pulling.progress?.fraction != null &&
              ` (${Math.round(sync.pulling.progress.fraction * 100)}%)`}
            …
          </div>
        )}
        {updateVersion && view.kind !== 'settings' && (
          <button
            type="button"
            className="bg-blue-50 px-4 py-1 text-center text-xs text-blue-800"
            onClick={() => setView({ kind: 'settings' })}
          >
            Version {updateVersion} is available. Open Settings to install.
          </button>
        )}
        <div className="min-h-0 flex-1">{content}</div>
      </main>
      {picker && (
        <NewChatPicker
          projects={fileable}
          allowCrossProject={s.access.canCreateCrossProjectChat}
          onPick={startDraft}
          onClose={() => setPicker(false)}
        />
      )}
    </div>
  );
}

function Shell() {
  const s = useSession();
  const [setupDone, setSetupDone] = useState(setupFlag.get());

  if (!supabaseConfigured) {
    return (
      <CenteredMessage title="Supabase isn’t configured">
        <ErrorNote>
          Copy .env.example to .env, fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, and
          restart. See SETUP.md.
        </ErrorNote>
      </CenteredMessage>
    );
  }
  if (s.loading)
    return (
      <CenteredMessage title="CUBE Desktop AI">
        <Spinner label="Loading…" />
      </CenteredMessage>
    );
  if (!setupDone || !s.session) {
    return (
      <FirstRun signedIn={Boolean(s.session)} config={s.config} onDone={() => setSetupDone(true)} />
    );
  }
  if (s.notAllowed) {
    return (
      <CenteredMessage title="Your account doesn’t have access yet">
        <p className="text-sm text-slate-600">
          {s.session.user.email} isn’t on the CUBE allowlist, or has been deactivated. Ask an exec
          to add you, then sign in again.
        </p>
        <Button onClick={() => void s.signOut()}>Sign out</Button>
      </CenteredMessage>
    );
  }
  if (!isAppVersionSupported(APP_VERSION, s.config)) {
    return (
      <CenteredMessage title="Please update CUBE Desktop AI">
        <p className="text-sm text-slate-600">
          This version ({APP_VERSION}) is older than the minimum ({s.config.minAppVersion}) set by
          the execs.
        </p>
        <SettingsPage chatModel={s.config.chatModel} />
      </CenteredMessage>
    );
  }
  return <Main />;
}

export default function App() {
  return (
    <SessionProvider>
      <Shell />
    </SessionProvider>
  );
}
