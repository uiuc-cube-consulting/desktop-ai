// The last page you had open (chat, project + tab, settings, admin tab), so a restart reopens
// it. Stored per laptop and per user. It's a convenience: if storage is unavailable or the
// saved chat/project is gone, the app opens on Home as before. Only ids are stored.
const KEY = 'cube.lastView.v1';

export type ProjectTab = 'chats' | 'info';
export type AdminTabName = 'projects' | 'people' | 'semesters' | 'config';

export type SavedView =
  | { kind: 'chat'; chatId: string }
  | { kind: 'project'; projectId: string; tab: ProjectTab }
  | { kind: 'settings' }
  | { kind: 'admin'; tab: AdminTabName };

const PROJECT_TABS: readonly string[] = ['chats', 'info'];
const ADMIN_TABS: readonly string[] = ['projects', 'people', 'semesters', 'config'];

/** Parse a stored value, rejecting anything malformed or saved by another user. */
export function parseSavedView(raw: string | null, userId: string): SavedView | null {
  if (!raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const { userId: owner, view } = v as { userId?: unknown; view?: Record<string, unknown> };
  if (owner !== userId || !view || typeof view !== 'object') return null;
  switch (view.kind) {
    case 'chat':
      return typeof view.chatId === 'string' ? { kind: 'chat', chatId: view.chatId } : null;
    case 'project':
      return typeof view.projectId === 'string' && PROJECT_TABS.includes(view.tab as string)
        ? { kind: 'project', projectId: view.projectId, tab: view.tab as ProjectTab }
        : null;
    case 'settings':
      return { kind: 'settings' };
    case 'admin':
      return ADMIN_TABS.includes(view.tab as string)
        ? { kind: 'admin', tab: view.tab as AdminTabName }
        : null;
    default:
      return null;
  }
}

export const lastView = {
  get(userId: string): SavedView | null {
    try {
      return parseSavedView(localStorage.getItem(KEY), userId);
    } catch {
      return null;
    }
  },
  set(userId: string, view: SavedView | null): void {
    try {
      if (view) localStorage.setItem(KEY, JSON.stringify({ userId, view }));
      else localStorage.removeItem(KEY);
    } catch {
      /* storage unavailable: the app opens on Home next time, which is fine */
    }
  },
};
