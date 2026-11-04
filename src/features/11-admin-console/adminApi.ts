// Every admin-console read and write. All of it goes through the normal anon client:
// RLS (and the functions in migrations/*_admin_console.sql) restrict these writes to execs,
// so hiding the Admin page from others is a convenience, not the protection.
import { supabase, type Enums, type Tables } from '@/lib/supabase';
import { friendlyDbError, normalizeEmail } from './adminHelpers';

export type Semester = Tables<'semesters'>;
export type Profile = Tables<'profiles'>;
export type Allowed = Tables<'allowed_emails'>;
export type ProjectRole = Enums<'project_role'>;
export type ProjectStatus = Enums<'project_status'>;
export type AdminProject = Tables<'projects'> & { semester: Semester };

export interface ProjectMember {
  userId: string;
  role: ProjectRole;
  name: string | null;
  email: string;
  active: boolean;
}

export interface PendingMember {
  email: string;
  role: ProjectRole;
}

/**
 * Throws a readable Error for a Supabase error, else returns the data. Without an error a
 * select always has data; writes without `.select()` return null, and callers ignore it.
 */
function check<T>(res: {
  data: T;
  error: { code?: string; message: string } | null;
}): NonNullable<T> {
  if (res.error) throw new Error(friendlyDbError(res.error));
  return res.data as NonNullable<T>;
}

// --- People ---------------------------------------------------------------------------

export async function listPeople(): Promise<{ allowed: Allowed[]; profiles: Profile[] }> {
  const [allowed, profiles] = await Promise.all([
    supabase.from('allowed_emails').select('*').order('email'),
    supabase.from('profiles').select('*').order('email'),
  ]);
  return { allowed: check(allowed), profiles: check(profiles) };
}

/** Allowlists several emails at once. Ones already on the list are left as they are. */
export async function addAllowed(emails: string[], grantExec: boolean, userId: string) {
  if (emails.length === 0) return;
  check(
    await supabase.from('allowed_emails').upsert(
      emails.map((email) => ({
        email: normalizeEmail(email),
        grant_exec: grantExec,
        added_by: userId,
      })),
      { onConflict: 'email', ignoreDuplicates: true },
    ),
  );
}

export async function removeAllowed(email: string) {
  check(await supabase.from('allowed_emails').delete().eq('email', email));
}

export async function setGrantExec(email: string, grantExec: boolean) {
  check(await supabase.from('allowed_emails').update({ grant_exec: grantExec }).eq('email', email));
}

export async function setProfileFlags(id: string, flags: { is_exec?: boolean; active?: boolean }) {
  check(await supabase.from('profiles').update(flags).eq('id', id));
}

// --- Semesters ------------------------------------------------------------------------

export async function listSemesters(): Promise<Semester[]> {
  return check(
    await supabase.from('semesters').select('*').order('starts_on', { ascending: false }),
  );
}

export async function saveSemester(s: {
  id?: string;
  name: string;
  starts_on: string;
  ends_on: string;
}) {
  const { id, ...fields } = s;
  check(
    id
      ? await supabase.from('semesters').update(fields).eq('id', id)
      : await supabase.from('semesters').insert(fields),
  );
}

export async function setCurrentSemester(id: string) {
  check(await supabase.rpc('set_current_semester', { p_semester_id: id }));
}

// --- Projects -------------------------------------------------------------------------

export async function listProjects(): Promise<AdminProject[]> {
  const data = check(
    await supabase
      .from('projects')
      .select('*, semester:semesters!inner(*)')
      .order('name', { ascending: true }),
  );
  return data as AdminProject[];
}

export interface ProjectInput {
  id?: string;
  semester_id: string;
  name: string;
  client_name: string | null;
  description: string | null;
  status: ProjectStatus;
  drive_folder_id: string | null;
}

export async function saveProject(p: ProjectInput): Promise<string> {
  const { id, ...fields } = p;
  if (id) {
    check(await supabase.from('projects').update(fields).eq('id', id));
    return id;
  }
  return check(await supabase.from('projects').insert(fields).select('id').single()).id;
}

// --- Members --------------------------------------------------------------------------

export async function listMembers(
  projectId: string,
): Promise<{ members: ProjectMember[]; pending: PendingMember[] }> {
  const [members, pending] = await Promise.all([
    supabase
      .from('project_members')
      .select('user_id, role, profile:profiles!inner(full_name, email, active)')
      .eq('project_id', projectId),
    supabase
      .from('pending_project_members')
      .select('email, role')
      .eq('project_id', projectId)
      .order('email'),
  ]);
  return {
    members: check(members)
      .map((m) => ({
        userId: m.user_id,
        role: m.role,
        name: m.profile.full_name,
        email: m.profile.email,
        active: m.profile.active,
      }))
      .sort(byRoleThenName),
    pending: check(pending),
  };
}

const ROLE_ORDER: Record<ProjectRole, number> = { pm: 0, sc: 1, consultant: 2 };
function byRoleThenName(a: ProjectMember, b: ProjectMember) {
  return (
    ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || (a.name ?? a.email).localeCompare(b.name ?? b.email)
  );
}

/**
 * Adds someone by email. Also allowlists them. Returns 'pending' when they haven't signed in
 * yet: they join the project automatically on first sign-in.
 */
export async function addMember(
  projectId: string,
  email: string,
  role: ProjectRole,
): Promise<'member' | 'pending'> {
  const status = check(
    await supabase.rpc('admin_add_project_member', {
      p_project_id: projectId,
      p_email: email,
      p_role: role,
    }),
  );
  return status === 'member' ? 'member' : 'pending';
}

export async function setMemberRole(projectId: string, userId: string, role: ProjectRole) {
  check(
    await supabase
      .from('project_members')
      .update({ role })
      .eq('project_id', projectId)
      .eq('user_id', userId),
  );
}

export async function removeMember(projectId: string, userId: string) {
  check(
    await supabase
      .from('project_members')
      .delete()
      .eq('project_id', projectId)
      .eq('user_id', userId),
  );
}

export async function setPendingRole(projectId: string, email: string, role: ProjectRole) {
  check(
    await supabase
      .from('pending_project_members')
      .update({ role })
      .eq('project_id', projectId)
      .eq('email', email),
  );
}

export async function removePending(projectId: string, email: string) {
  check(
    await supabase
      .from('pending_project_members')
      .delete()
      .eq('project_id', projectId)
      .eq('email', email),
  );
}

// --- App config -----------------------------------------------------------------------

export async function listConfigRows(): Promise<Tables<'app_config'>[]> {
  return check(await supabase.from('app_config').select('*'));
}

export async function saveConfigValue(key: string, value: string | number | string[]) {
  check(await supabase.from('app_config').upsert({ key, value }));
}
