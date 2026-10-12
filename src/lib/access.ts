// Client-side mirror of the access rules, used ONLY to decide what to show in the UI
// (which buttons, which projects in the picker). The database enforces the real rules
// with RLS (supabase/migrations/*_rls.sql). If these ever disagree, the database wins.
import type { ProjectRole } from './types';

export interface Membership {
  projectId: string;
  role: ProjectRole;
  semesterIsCurrent: boolean;
}

export interface AccessInput {
  isExec: boolean;
  memberships: Membership[];
}

export interface Access {
  isExec: boolean;
  /** PM/SC on any project in the current semester -> may browse everything (read only). */
  isLead: boolean;
  /** Projects this user can file chats into. 'all' for execs. */
  canFileChatIn: (projectId: string) => boolean;
  canCreateCrossProjectChat: boolean;
  canWriteNotes: (projectId: string) => boolean;
  /** Whether the "Browse all projects" section should appear. */
  canBrowseAll: boolean;
}

export function computeAccess({ isExec, memberships }: AccessInput): Access {
  const member = new Set(memberships.map((m) => m.projectId));
  const leadOn = new Set(
    memberships.filter((m) => m.role === 'pm' || m.role === 'sc').map((m) => m.projectId),
  );
  const isLead = memberships.some(
    (m) => (m.role === 'pm' || m.role === 'sc') && m.semesterIsCurrent,
  );
  return {
    isExec,
    isLead,
    canFileChatIn: (id) => isExec || member.has(id),
    canCreateCrossProjectChat: isExec,
    canWriteNotes: (id) => isExec || leadOn.has(id),
    canBrowseAll: isExec || isLead,
  };
}

/**
 * Which project a new chat goes into by default: the user's project in the current
 * semester; if several, the most recently used one (caller passes that ordering).
 * Returns null when the user must pick (or, for execs with no projects, cross-project).
 */
export function defaultProjectForNewChat(
  memberships: Membership[],
  recentProjectIds: string[] = [],
): string | null {
  const current = memberships.filter((m) => m.semesterIsCurrent).map((m) => m.projectId);
  if (current.length === 1) return current[0]!;
  const recent = recentProjectIds.find((id) => current.includes(id));
  return recent ?? null;
}
