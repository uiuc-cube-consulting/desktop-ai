import { openUrl } from '@tauri-apps/plugin-opener';
import { ExternalLink, FolderKanban, Plus, UserPlus, X } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { isTauri } from '@/lib/http';
import { useSession } from '@/lib/session';
import { cn } from '@/lib/utils';
import {
  addMember,
  listMembers,
  listPeople,
  listProjects,
  listSemesters,
  removeMember,
  removePending,
  saveProject,
  setMemberRole,
  setPendingRole,
  type AdminProject,
  type ProjectInput,
  type ProjectRole,
  type ProjectStatus,
  type Semester,
} from './adminApi';
import { driveFolderUrl, normalizeEmail, parseDriveFolderId } from './adminHelpers';
import { useLoad } from './useLoad';

const ROLES: { value: ProjectRole; label: string }[] = [
  { value: 'pm', label: 'PM' },
  { value: 'sc', label: 'SC' },
  { value: 'consultant', label: 'Consultant' },
];

const STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
];

function openDrive(id: string) {
  const url = driveFolderUrl(id);
  if (isTauri()) void openUrl(url);
  else window.open(url, '_blank', 'noopener');
}

function RoleSelect({
  value,
  onChange,
  label,
  disabled,
}: {
  value: ProjectRole;
  onChange: (r: ProjectRole) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as ProjectRole)} disabled={disabled}>
      <SelectTrigger size="sm" className="w-32" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ROLES.map((r) => (
          <SelectItem key={r.value} value={r.value}>
            {r.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// --- Team -----------------------------------------------------------------------------

function TeamPanel({ project, knownEmails }: { project: AdminProject; knownEmails: string[] }) {
  const session = useSession();
  const load = useCallback(() => listMembers(project.id), [project.id]);
  const { data, error, loading, reload } = useLoad(load);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ProjectRole>('consultant');
  const [busy, setBusy] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ label: string; run: () => Promise<void> } | null>(
    null,
  );

  const after = async (msg: string) => {
    toast.success(msg);
    await Promise.all([reload(), session.refresh()]);
  };
  const attempt = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const add = async () => {
    setBusy(true);
    setAddError(null);
    try {
      const status = await addMember(project.id, email, role);
      const who = normalizeEmail(email);
      setEmail('');
      await after(
        status === 'member'
          ? `Added ${who} to ${project.name}`
          : `${who} will join ${project.name} when they first sign in`,
      );
    } catch (e) {
      setAddError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-base font-semibold">Team</h3>
        <p className="text-xs text-muted">
          1 PM and up to 2 SCs. Add people by email, even before they’ve signed in: they’re allowed
          to sign in and join this project automatically.
        </p>
      </div>

      {error ? (
        <ErrorState
          title="Couldn’t load the team"
          description={error}
          action={<Button onClick={() => void reload()}>Try again</Button>}
        />
      ) : loading && !data ? (
        <Spinner label="Loading team…" />
      ) : data && data.members.length + data.pending.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-strong px-4 py-3 text-ui text-muted">
          Nobody on this project yet. Add the PM first.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {data?.members.map((m) => (
            <li key={m.userId} className="flex items-center gap-3 px-4 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-ui font-semibold">{m.name || m.email}</div>
                {m.name && <div className="truncate text-xs text-muted">{m.email}</div>}
              </div>
              {!m.active && <Badge variant="danger">Deactivated</Badge>}
              <RoleSelect
                value={m.role}
                label={`Role for ${m.email}`}
                onChange={(r) =>
                  void attempt(async () => {
                    await setMemberRole(project.id, m.userId, r);
                    await after(
                      `${m.name || m.email} is now ${ROLES.find((x) => x.value === r)?.label}`,
                    );
                  })
                }
              />
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Remove ${m.email} from ${project.name}`}
                onClick={() =>
                  setRemoving({
                    label: m.name || m.email,
                    run: () => removeMember(project.id, m.userId),
                  })
                }
              >
                <X />
              </Button>
            </li>
          ))}
          {data?.pending.map((p) => (
            <li key={p.email} className="flex items-center gap-3 px-4 py-2">
              <div className="min-w-0 flex-1 truncate text-ui">{p.email}</div>
              <Badge variant="outline">Joins on first sign-in</Badge>
              <RoleSelect
                value={p.role}
                label={`Role for ${p.email}`}
                onChange={(r) =>
                  void attempt(async () => {
                    await setPendingRole(project.id, p.email, r);
                    await after(
                      `${p.email} will join as ${ROLES.find((x) => x.value === r)?.label}`,
                    );
                  })
                }
              />
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Remove ${p.email} from ${project.name}`}
                onClick={() =>
                  setRemoving({ label: p.email, run: () => removePending(project.id, p.email) })
                }
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="flex flex-wrap items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <div className="min-w-56 flex-1">
          <Input
            aria-label="Email to add"
            placeholder="netid@illinois.edu"
            list={`people-${project.id}`}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setAddError(null);
            }}
            required
          />
          <datalist id={`people-${project.id}`}>
            {knownEmails.map((e) => (
              <option key={e} value={e} />
            ))}
          </datalist>
        </div>
        <RoleSelect value={role} onChange={setRole} label="Role for the new member" />
        <Button type="submit" disabled={busy || !email.trim()}>
          <UserPlus /> {busy ? 'Adding…' : 'Add to team'}
        </Button>
        {addError && <p className="w-full text-xs text-danger">{addError}</p>}
      </form>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.label} from ${project.name}?`}
        description="They lose access to this project’s chats and notes (unless they’re an exec or lead another current project). Their chats stay in the project."
        confirmLabel="Remove"
        onConfirm={async () => {
          if (!removing) return;
          await attempt(async () => {
            await removing.run();
            await after(`Removed ${removing.label}`);
          });
          setRemoving(null);
        }}
      />
    </section>
  );
}

// --- Project form ---------------------------------------------------------------------

function ProjectForm({
  project,
  semesters,
  onSaved,
}: {
  project: AdminProject | null;
  semesters: Semester[];
  onSaved: (id: string) => Promise<void>;
}) {
  const current = semesters.find((s) => s.is_current) ?? semesters[0];
  const [form, setForm] = useState<ProjectInput>(() =>
    project
      ? {
          id: project.id,
          semester_id: project.semester_id,
          name: project.name,
          client_name: project.client_name,
          description: project.description,
          status: project.status,
          drive_folder_id: project.drive_folder_id,
        }
      : {
          semester_id: current?.id ?? '',
          name: '',
          client_name: '',
          description: '',
          status: 'active',
          drive_folder_id: null,
        },
  );
  const [driveInput, setDriveInput] = useState(project?.drive_folder_id ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const folderId = parseDriveFolderId(driveInput);
  const driveInvalid = driveInput.trim() !== '' && !folderId;

  const save = async () => {
    if (driveInvalid) return setError('The Drive link isn’t a folder link. See the hint below it.');
    setSaving(true);
    setError(null);
    try {
      const id = await saveProject({
        ...form,
        name: form.name.trim(),
        client_name: form.client_name?.trim() || null,
        description: form.description?.trim() || null,
        drive_folder_id: folderId,
      });
      toast.success(project ? 'Project saved' : `Created ${form.name.trim()}`);
      await onSaved(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-ui font-semibold">Project name</span>
          <Input
            value={form.name}
            placeholder="Acme Retail Expansion"
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </label>
        <label className="block space-y-1">
          <span className="text-ui font-semibold">Client</span>
          <Input
            value={form.client_name ?? ''}
            placeholder="Acme Retail"
            onChange={(e) => setForm({ ...form, client_name: e.target.value })}
          />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-ui font-semibold">Description</span>
        <Textarea
          rows={2}
          value={form.description ?? ''}
          placeholder="One line on what the engagement is about"
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <span className="text-ui font-semibold">Semester</span>
          <Select
            value={form.semester_id}
            onValueChange={(v) => setForm({ ...form, semester_id: v })}
          >
            <SelectTrigger aria-label="Semester">
              <SelectValue placeholder="Pick a semester" />
            </SelectTrigger>
            <SelectContent>
              {semesters.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                  {s.is_current ? ' (current)' : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <span className="text-ui font-semibold">Status</span>
          <Select
            value={form.status}
            onValueChange={(v) => setForm({ ...form, status: v as ProjectStatus })}
          >
            <SelectTrigger aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <label className="block space-y-1">
        <span className="text-ui font-semibold">Google Drive folder</span>
        <Input
          value={driveInput}
          placeholder="https://drive.google.com/drive/folders/…"
          aria-invalid={driveInvalid || undefined}
          onChange={(e) => {
            setDriveInput(e.target.value);
            setError(null);
          }}
        />
        <span
          className={cn(
            'flex items-center gap-2 text-xs',
            driveInvalid ? 'text-danger' : 'text-muted',
          )}
        >
          {driveInvalid ? (
            'That isn’t a Drive folder link. Open the folder in Drive and copy the address bar.'
          ) : folderId ? (
            <>
              Linked to folder <span className="font-mono">{folderId.slice(0, 12)}…</span>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                onClick={() => openDrive(folderId)}
              >
                Open in Drive <ExternalLink />
              </Button>
            </>
          ) : (
            'Paste the project folder’s link. Members only see files they can already open in Drive.'
          )}
        </span>
      </label>
      {error && <ErrorState title="Couldn’t save the project" description={error} />}
      <div className="flex justify-end">
        <Button
          type="submit"
          variant="primary"
          disabled={saving || !form.name.trim() || !form.semester_id}
        >
          {saving ? 'Saving…' : project ? 'Save project' : 'Create project'}
        </Button>
      </div>
    </form>
  );
}

// --- Page -----------------------------------------------------------------------------

const loadAll = () =>
  Promise.all([listProjects(), listSemesters(), listPeople()]).then(
    ([projects, semesters, people]) => ({ projects, semesters, people }),
  );

export function ProjectsAdmin() {
  const session = useSession();
  const { data, error, loading, reload } = useLoad(loadAll);
  const [selected, setSelected] = useState<string | 'new' | null>(null);
  const [semesterFilter, setSemesterFilter] = useState<string>('current');

  const semesters = useMemo(() => data?.semesters ?? [], [data]);
  const currentId = semesters.find((s) => s.is_current)?.id;
  const filterId = semesterFilter === 'current' ? currentId : semesterFilter;
  const projects = (data?.projects ?? []).filter(
    (p) => semesterFilter === 'all' || p.semester_id === filterId,
  );
  const knownEmails = useMemo(
    () =>
      [
        ...new Set([
          ...(data?.people.profiles ?? []).filter((p) => p.active).map((p) => p.email),
          ...(data?.people.allowed ?? []).map((a) => a.email),
        ]),
      ].sort(),
    [data],
  );
  const project = data?.projects.find((p) => p.id === selected) ?? null;

  if (error)
    return (
      <div className="mx-auto max-w-3xl px-6 py-6">
        <ErrorState
          title="Couldn’t load projects"
          description={error}
          action={<Button onClick={() => void reload()}>Try again</Button>}
        />
      </div>
    );
  if (loading && !data)
    return (
      <div className="flex gap-6 px-6 py-6" aria-label="Loading projects">
        <div className="w-72 space-y-2">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
        <Skeleton className="h-64 flex-1" />
      </div>
    );
  if (semesters.length === 0)
    return (
      <EmptyState
        icon={FolderKanban}
        title="Create a semester first"
        description="Projects belong to a semester. Add this semester in the Semesters tab."
      />
    );

  return (
    <div className="flex min-h-full">
      <aside className="w-72 shrink-0 space-y-3 border-r border-border px-4 py-5">
        <div className="flex items-center gap-2">
          <Select value={semesterFilter} onValueChange={setSemesterFilter}>
            <SelectTrigger size="sm" className="flex-1" aria-label="Semester">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="current">Current semester</SelectItem>
              {semesters.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
              <SelectItem value="all">All semesters</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" onClick={() => setSelected('new')}>
            <Plus /> New
          </Button>
        </div>
        {projects.length === 0 ? (
          <p className="px-1 text-xs leading-relaxed text-muted">
            No projects in this semester yet. Use <strong className="text-fg">New</strong> to add
            one.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {projects.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelected(p.id)}
                  aria-current={selected === p.id || undefined}
                  className={cn(
                    'relative w-full rounded-md px-3 py-2 text-left transition-colors hover:bg-hover',
                    selected === p.id &&
                      'bg-subtle before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-gold',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-ui font-semibold">{p.name}</span>
                    {p.status !== 'active' && (
                      <Badge variant="outline">
                        {STATUSES.find((s) => s.value === p.status)?.label}
                      </Badge>
                    )}
                  </div>
                  <div className="truncate text-xs text-muted">
                    {p.client_name || 'No client set'}
                    {semesterFilter === 'all' && ` · ${p.semester.name}`}
                    {!p.drive_folder_id && ' · no Drive folder'}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <div className="min-w-0 flex-1 px-6 py-5">
        {selected === null ? (
          <EmptyState
            icon={FolderKanban}
            title="Pick a project"
            description="Edit its details and Drive folder, and choose who’s on the team. Or create a new one."
          />
        ) : (
          <div className="mx-auto max-w-2xl space-y-8" key={selected}>
            <div>
              <h2 className="mb-3 text-base font-semibold">
                {project ? project.name : 'New project'}
              </h2>
              <ProjectForm
                project={project}
                semesters={semesters}
                onSaved={async (id) => {
                  await Promise.all([reload(), session.refresh()]);
                  setSelected(id);
                }}
              />
            </div>
            {project && <TeamPanel project={project} knownEmails={knownEmails} />}
          </div>
        )}
      </div>
    </div>
  );
}
