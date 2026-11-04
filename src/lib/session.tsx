// App-wide session state: who is signed in, their profile, memberships, the projects they
// can see, and remote config. Loaded once after sign-in; refresh() reloads it.
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { driveTokens } from './auth/google';
import { computeAccess, type Access, type Membership } from './access';
import { DEFAULT_CONFIG, loadConfig, type AppConfig } from './config';
import { supabase, type Tables } from './supabase';

export type Project = Tables<'projects'> & { semester: Tables<'semesters'> };

export interface SessionState {
  loading: boolean;
  session: Session | null;
  profile: Tables<'profiles'> | null;
  /** Signed in to Supabase but no profile row: not on the allowlist (or deactivated). */
  notAllowed: boolean;
  memberships: (Membership & { project: Project })[];
  /** Every project RLS lets this user read (own projects; everything for leads/execs). */
  projects: Project[];
  access: Access;
  config: AppConfig;
  configSource: 'remote' | 'cached' | 'default';
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<SessionState | null>(null);

export function useSession(): SessionState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession must be inside <SessionProvider>');
  return v;
}

const noAccess = computeAccess({ isExec: false, memberships: [] });

/**
 * What to do with an auth event, given the user whose data is already loaded.
 *
 * auth-js re-emits SIGNED_IN for the same user every time the window becomes visible again
 * (GoTrueClient._recoverAndRefresh). Treating that as a fresh sign-in showed the full-screen
 * loader, which unmounted the app and dropped you on Home (#88). Only a different user is a
 * real sign-in; anything for the same user just updates the session or reloads quietly.
 */
export function authEventAction(
  event: AuthChangeEvent,
  loadedUserId: string | null,
  next: Session | null,
): 'ignore' | 'update' | 'reload' | 'background-reload' {
  const sameUser = Boolean(next && loadedUserId === next.user.id);
  switch (event) {
    case 'TOKEN_REFRESHED':
      return 'update';
    case 'SIGNED_IN':
      return sameUser ? 'update' : 'reload';
    case 'USER_UPDATED':
      return sameUser ? 'background-reload' : 'reload';
    case 'SIGNED_OUT':
      return 'reload';
    default:
      return 'ignore';
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Tables<'profiles'> | null>(null);
  const [memberships, setMemberships] = useState<SessionState['memberships']>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [configSource, setConfigSource] = useState<SessionState['configSource']>('default');

  // `background` reloads without the full-screen "Loading your projects…" state, so the
  // current page stays open (e.g. after an exec changes projects in Admin).
  // Whose profile/projects are loaded (or loading). Only a change of user shows the loader.
  const loadedUserId = useRef<string | null>(null);

  const load = useCallback(async (s: Session | null, background = false) => {
    loadedUserId.current = s?.user.id ?? null;
    setSession(s);
    if (!s) {
      setProfile(null);
      setMemberships([]);
      setProjects([]);
      setLoading(false);
      return;
    }
    if (!background) setLoading(true);
    const uid = s.user.id;
    const [prof, mems, projs, cfg] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('project_members').select('project_id, role').eq('user_id', uid),
      supabase
        .from('projects')
        .select('*, semester:semesters!inner(*)')
        .order('created_at', { ascending: false }),
      loadConfig(supabase),
    ]);
    const allProjects = (projs.data ?? []) as Project[];
    const byId = new Map(allProjects.map((p) => [p.id, p]));
    setProfile(prof.data ?? null);
    setProjects(allProjects);
    setMemberships(
      (mems.data ?? [])
        .filter((m) => byId.has(m.project_id))
        .map((m) => {
          const project = byId.get(m.project_id)!;
          return {
            projectId: m.project_id,
            role: m.role,
            semesterIsCurrent: project.semester.is_current,
            project,
          };
        }),
    );
    setConfig(cfg.config);
    setConfigSource(cfg.source);
    setLoading(false);
  }, []);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      const action = authEventAction(event, loadedUserId.current, s);
      if (action === 'update') setSession(s);
      else if (action === 'reload') void load(s);
      else if (action === 'background-reload') void load(s, true);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const access = useMemo(
    () => (profile?.active ? computeAccess({ isExec: profile.is_exec, memberships }) : noAccess),
    [profile, memberships],
  );

  const value: SessionState = {
    loading,
    session,
    profile,
    notAllowed: Boolean(session && !loading && (!profile || !profile.active)),
    memberships,
    projects,
    access,
    config,
    configSource,
    refresh: () => supabase.auth.getSession().then(({ data }) => load(data.session, true)),
    signOut: async () => {
      await driveTokens.clear();
      await supabase.auth.signOut();
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
