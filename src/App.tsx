import { Download, FileQuestion, Lock, Plus, Settings2, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorState, Notice } from './components/ErrorState';
import { Logo, LogoMark } from './components/Logo';
import type { RoleKind } from './components/RoleBadge';
import { Button } from './components/ui/button';
import { Toaster, toast } from './components/ui/sonner';
import { Spinner } from './components/ui/spinner';
import { TooltipProvider } from './components/ui/tooltip';
import { defaultProjectForNewChat } from './lib/access';
import { isAppVersionSupported } from './lib/config';
import { lastView, type SavedView } from './lib/lastView';
import { SessionProvider, useSession } from './lib/session';
import { ollama } from './lib/ollama';
import { supabase, supabaseConfigured } from './lib/supabase';
import { useOnline } from './lib/useOnline';
import { APP_VERSION } from './lib/version';
import { backfillChatIndex, inBackground } from './features/02-rag/indexer';
import { listVisibleChats, ownerNames, type Chat } from './features/01-chat/chatApi';
import { ChatView } from './features/01-chat/ChatView';
import { NewChatPicker } from './features/01-chat/NewChatPicker';
import { ProjectPage } from './features/01-chat/ProjectPage';
import { Sidebar, type Selection } from './features/01-chat/Sidebar';
import { buildSidebar } from './features/01-chat/sidebarModel';
import { FirstRun } from './features/06-setup-and-models/FirstRun';
import { AdminPage, type AdminTab } from './features/11-admin-console/AdminPage';
import { OnboardingTour } from './features/28-onboarding-guide/OnboardingTour';
import { shouldShowTour, tourFlag } from './features/28-onboarding-guide/tourState';
import { setupFlag } from './features/06-setup-and-models/modelManager';
import { SettingsPage } from './features/06-setup-and-models/SettingsPage';
import { useBackgroundModelSync } from './features/06-setup-and-models/useBackgroundModelSync';
import { useOllamaHealth } from './features/06-setup-and-models/useOllamaHealth';
import { checkForUpdate } from './features/06-setup-and-models/updater';

type View =
  | { kind: 'empty' }
  | { kind: 'chat'; chatId: string; key: string }
  | { kind: 'draft'; projectId: string | null; key: string }
  | { kind: 'project'; projectId: string; tab: 'chats' | 'info' }
  | { kind: 'settings' }
  | { kind: 'admin'; tab: AdminTab };

let draftCounter = 0;

/** What to remember for a restart. Drafts aren't saved yet, so they keep the previous page. */
function toSaved(view: View): SavedView | null | undefined {
  switch (view.kind) {
    case 'chat':
      return { kind: 'chat', chatId: view.chatId };
    case 'project':
      return { kind: 'project', projectId: view.projectId, tab: view.tab };
    case 'settings':
      return { kind: 'settings' };
    case 'admin':
      return { kind: 'admin', tab: view.tab };
    case 'draft':
      return undefined;
    default:
      return null;
  }
}

function fromSaved(saved: SavedView | null, isExec: boolean): View {
  if (!saved) return { kind: 'empty' };
  if (saved.kind === 'chat') return { kind: 'chat', chatId: saved.chatId, key: saved.chatId };
  if (saved.kind === 'admin' && !isExec) return { kind: 'empty' };
  return saved;
}

function Home({ onNewChat }: { onNewChat: () => void }) {
  const facts = [
    {
      icon: Lock,
      title: 'Runs on this laptop',
      body: 'Prompts and client files are processed locally, never by an AI company.',
    },
    {
      icon: Sparkles,
      title: 'Knows your project',
      body: 'Answers draw on the project’s notes, earlier chats and Drive folder.',
    },
    {
      icon: FileQuestion,
      title: 'Shows its sources',
      body: 'Every answer is numbered back to where it came from.',
    },
  ];
  return (
    <div className="flex h-full items-center justify-center overflow-y-auto p-8">
      <div className="w-full max-w-2xl">
        <LogoMark className="mb-5 size-11 text-xs" />
        <h1 className="text-2xl font-bold tracking-tight">Your private consulting assistant</h1>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
          Ask about your engagement and get answers grounded in your team’s work. Chats are saved to
          the project so teammates can build on them.
        </p>
        <Button variant="primary" size="lg" className="mt-6" onClick={onNewChat}>
          <Plus /> Start a new chat
        </Button>
        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          {facts.map((f) => (
            <div key={f.title} className="rounded-lg border border-border p-4">
              <f.icon className="mb-2 size-4 text-gold-deep" aria-hidden />
              <div className="text-ui font-semibold">{f.title}</div>
              <div className="mt-1 text-xs leading-relaxed text-muted">{f.body}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Main() {
  const s = useSession();
  const online = useOnline();
  const [chats, setChats] = useState<Chat[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const userId = s.session?.user.id;
  // Reopen the last page after a restart (#88). Checked against real data once chats load.
  const [view, setView] = useState<View>(() =>
    fromSaved(userId ? lastView.get(userId) : null, s.access.isExec),
  );
  const [restoring, setRestoring] = useState(view.kind !== 'empty');
  const [chatsLoaded, setChatsLoaded] = useState(false);
  const [picker, setPicker] = useState(false);
  const [updateVersion, setUpdateVersion] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Main only renders once setup is done and the account has access.
  const [tourOpen, setTourOpen] = useState(() =>
    shouldShowTour({ done: tourFlag.get(), signedIn: Boolean(s.session), hasAccess: true }),
  );
  const sync = useBackgroundModelSync(s.config, true);
  const health = useOllamaHealth(sync.chatModel, Boolean(sync.pulling));

  // After an embed_model change, re-embed this user's older chats in the background (#23).
  useEffect(() => {
    if (!sync.ready || !userId) return;
    inBackground('chat re-embed', () =>
      backfillChatIndex({ supabase, embedder: ollama(), embedModel: s.config.embedModel }, userId),
    );
  }, [sync.ready, userId, s.config.embedModel]);

  const reloadChats = useCallback(async () => {
    try {
      const list = await listVisibleChats();
      setChats(list);
      setNames(await ownerNames([...new Set(list.map((c) => c.owner_id))]));
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
    } finally {
      setChatsLoaded(true);
    }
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

  // A restored chat or project may have been deleted, archived or unshared since: open Home.
  useEffect(() => {
    if (!restoring || !chatsLoaded) return;
    const gone =
      (view.kind === 'chat' && !chats.some((c) => c.id === view.chatId)) ||
      (view.kind === 'project' && !projectsById.has(view.projectId));
    // Reconciling the restored page with data that just arrived from Supabase.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (gone) setView({ kind: 'empty' });
    setRestoring(false);
  }, [restoring, chatsLoaded, chats, projectsById, view]);

  useEffect(() => {
    if (!userId) return;
    const saved = toSaved(view);
    if (saved !== undefined) lastView.set(userId, saved);
  }, [view, userId]);
  const memberIds = useMemo(() => new Set(s.memberships.map((m) => m.projectId)), [s.memberships]);
  const roleFor = (projectId: string): RoleKind =>
    s.memberships.find((m) => m.projectId === projectId)?.role ??
    (s.access.isExec ? 'exec' : 'readonly');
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
    else
      toast.warning('You’re not on a project this semester yet', {
        description: 'Ask an exec to add you to your project team.',
      });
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
    else if (sel.kind === 'admin') setView({ kind: 'admin', tab: 'projects' });
    else setView({ kind: 'settings' });
  };

  const selection: Selection =
    view.kind === 'chat'
      ? { kind: 'chat', chatId: view.chatId }
      : view.kind === 'project'
        ? { kind: 'project', projectId: view.projectId }
        : view.kind === 'settings'
          ? { kind: 'settings' }
          : view.kind === 'admin'
            ? { kind: 'admin' }
            : null;

  let content: React.ReactNode;
  if (view.kind === 'settings') {
    content = (
      <SettingsPage
        chatModel={sync.chatModel}
        picker={sync.picker}
        onShowTour={() => setTourOpen(true)}
      />
    );
  } else if (view.kind === 'admin') {
    content = <AdminPage tab={view.tab} onTab={(tab) => setView({ kind: 'admin', tab })} />;
  } else if (view.kind === 'project') {
    const project = projectsById.get(view.projectId);
    content = project ? (
      <ProjectPage
        project={project}
        tab={view.tab}
        chats={chats.filter((c) => c.project_id === project.id)}
        names={names}
        role={roleFor(project.id)}
        canStartChat={s.access.canFileChatIn(project.id)}
        onTab={(tab) => setView({ ...view, tab })}
        onOpenChat={openChat}
        onNewChat={() => startDraft(project.id)}
      />
    ) : (
      <ErrorState
        layout="page"
        tone="warning"
        title="Project not found"
        description="It may have been archived, or you no longer have access."
      />
    );
  } else if (view.kind === 'chat' || view.kind === 'draft') {
    const chat = view.kind === 'chat' ? (chats.find((c) => c.id === view.chatId) ?? null) : null;
    const projectId = chat ? chat.project_id : view.kind === 'draft' ? view.projectId : null;
    if (view.kind === 'chat' && !chat) {
      content = (
        <div className="flex h-full items-center justify-center">
          <Spinner label="Loading chat…" />
        </div>
      );
    } else {
      content = (
        <ChatView
          key={view.key}
          chat={chat}
          draftProjectId={view.kind === 'draft' ? view.projectId : undefined}
          project={projectId ? (projectsById.get(projectId) ?? null) : null}
          role={projectId ? roleFor(projectId) : 'exec'}
          chatModel={sync.chatModel}
          ollamaDown={health === 'down'}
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
    content = <Home onNewChat={newChat} />;
  }

  return (
    <div className="flex h-full">
      <Sidebar
        model={sidebar}
        selection={selection}
        onSelect={onSelect}
        onNewChat={newChat}
        status={{
          state: health,
          model: sync.chatModel,
          progress: sync.pulling?.progress?.fraction ?? null,
          onFix: () => setView({ kind: 'settings' }),
        }}
      />
      <main className="flex min-w-0 flex-1 flex-col bg-background">
        {!online && (
          <Notice tone="offline" className="rounded-none border-x-0 border-t-0">
            You’re offline. The model still runs locally, but chats can’t be loaded or saved until
            you reconnect.
          </Notice>
        )}
        {online && loadError && (
          <Notice
            tone="error"
            className="rounded-none border-x-0 border-t-0"
            action={
              <Button size="sm" onClick={() => void reloadChats()}>
                Try again
              </Button>
            }
          >
            Can’t reach CUBE’s database, so your chats didn’t load. ({loadError})
          </Notice>
        )}
        {sync.pulling && (
          <Notice tone="warning" className="rounded-none border-x-0 border-t-0">
            <span className="inline-flex items-center gap-1.5">
              <Download className="size-3.5" aria-hidden />
              Downloading {sync.pulling.model} in the background
              {sync.pulling.progress?.fraction != null &&
                ` (${Math.round(sync.pulling.progress.fraction * 100)}%)`}
              . You can keep working.
            </span>
          </Notice>
        )}
        {updateVersion && view.kind !== 'settings' && (
          <Notice
            tone="info"
            className="rounded-none border-x-0 border-t-0"
            action={
              <Button size="sm" onClick={() => setView({ kind: 'settings' })}>
                Open Settings
              </Button>
            }
          >
            Version {updateVersion} is available.
          </Notice>
        )}
        <div className="min-h-0 flex-1">{content}</div>
      </main>
      <OnboardingTour
        open={tourOpen}
        onDone={() => {
          tourFlag.set(true);
          setTourOpen(false);
        }}
      />
      {picker && (
        <NewChatPicker
          projects={fileable}
          roleFor={roleFor}
          allowCrossProject={s.access.canCreateCrossProjectChat}
          onPick={startDraft}
          onClose={() => setPicker(false)}
        />
      )}
    </div>
  );
}

function FullScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col bg-subtle">
      <div className="px-6 py-4">
        <Logo />
      </div>
      <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto px-6 pb-10">
        <div className="w-full max-w-xl">{children}</div>
      </div>
    </div>
  );
}

function Shell() {
  const s = useSession();
  const [setupDone, setSetupDone] = useState(setupFlag.get());

  if (!supabaseConfigured) {
    return (
      <FullScreen>
        <ErrorState
          layout="page"
          icon={Settings2}
          title="Supabase isn’t configured"
          description={
            <>
              Copy <code>.env.example</code> to <code>.env.local</code>, fill in{' '}
              <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, and restart.
              See the README, “Configure”.
            </>
          }
        />
      </FullScreen>
    );
  }
  if (s.loading)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-subtle">
        <Logo />
        <Spinner label="Loading your projects…" />
      </div>
    );
  if (!setupDone || !s.session) {
    return (
      <FirstRun signedIn={Boolean(s.session)} config={s.config} onDone={() => setSetupDone(true)} />
    );
  }
  if (s.notAllowed) {
    return (
      <FullScreen>
        <ErrorState
          layout="page"
          icon={Lock}
          tone="warning"
          title="Your account doesn’t have access yet"
          description={
            <>
              <strong className="text-fg">{s.session.user.email}</strong> isn’t on the CUBE
              allowlist, or has been deactivated. Ask an exec to add you, then sign in again.
            </>
          }
          action={<Button onClick={() => void s.signOut()}>Sign out</Button>}
        />
      </FullScreen>
    );
  }
  if (!isAppVersionSupported(APP_VERSION, s.config)) {
    return (
      <FullScreen>
        <ErrorState
          layout="page"
          icon={Download}
          tone="info"
          title="Please update CUBE Desktop AI"
          description={`This version (${APP_VERSION}) is older than the minimum (${s.config.minAppVersion}) set by the execs.`}
        />
        <div className="rounded-lg border border-border bg-background">
          <SettingsPage chatModel={s.config.chatModel} />
        </div>
      </FullScreen>
    );
  }
  return <Main />;
}

export default function App() {
  return (
    <TooltipProvider>
      <SessionProvider>
        <Shell />
      </SessionProvider>
      <Toaster />
    </TooltipProvider>
  );
}
