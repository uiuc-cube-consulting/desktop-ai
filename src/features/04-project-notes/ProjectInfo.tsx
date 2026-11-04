// "Project info" tab: manual project notes by category. PM/SC on the project and execs can
// edit; everyone else who can see the project reads. The database enforces the same rule.
import { FolderOpen, Lock, NotebookPen, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CollapsibleText } from '@/components/CollapsibleText';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Markdown } from '@/components/Markdown';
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
import { Textarea } from '@/components/ui/textarea';
import { relativeTime } from '@/lib/format';
import { ollama } from '@/lib/ollama';
import { useSession, type Project } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { backfillNoteIndex, inBackground, reindexNote } from '../02-rag/indexer';
import {
  CATEGORIES,
  deleteNote,
  groupByCategory,
  listNotes,
  saveNote,
  type Note,
  type NoteCategory,
} from './notesApi';

interface Draft {
  id?: string;
  title: string;
  body: string;
  category: NoteCategory;
}

function NoteEditor({
  draft,
  onCancel,
  onSave,
}: {
  draft: Draft;
  onCancel: () => void;
  onSave: (d: Draft) => Promise<void>;
}) {
  const [d, setD] = useState(draft);
  const [saving, setSaving] = useState(false);
  return (
    <form
      className="space-y-3 rounded-lg border border-gold bg-surface p-4 ring-2 ring-gold/20"
      onSubmit={(e) => {
        e.preventDefault();
        setSaving(true);
        void onSave(d).finally(() => setSaving(false));
      }}
    >
      <div className="flex gap-2">
        <Input
          required
          maxLength={200}
          autoFocus
          aria-label="Note title"
          placeholder="Title"
          className="flex-1 text-sm font-semibold"
          value={d.title}
          onChange={(e) => setD({ ...d, title: e.target.value })}
        />
        <Select
          value={d.category}
          onValueChange={(v) => setD({ ...d, category: v as NoteCategory })}
        >
          <SelectTrigger className="w-44" aria-label="Category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Textarea
        rows={10}
        aria-label="Note body"
        placeholder={CATEGORIES.find((c) => c.value === d.category)?.hint || 'Markdown supported'}
        // A fixed, larger area that scrolls inside, instead of growing with the note (#90).
        autoGrow={false}
        className="h-80 resize-y font-mono text-ui"
        value={d.body}
        onChange={(e) => setD({ ...d, body: e.target.value })}
      />
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs text-muted">
          Markdown supported. Visible to everyone who can see this project.
        </span>
        <div className="flex gap-2">
          <Button onClick={onCancel}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save note'}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function ProjectInfo({ project }: { project: Project }) {
  const { access, session, config } = useSession();
  const canWrite = access.canWriteNotes(project.id);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);

  const load = useCallback(
    () => listNotes(project.id).then(setNotes, (e) => setError(String(e))),
    [project.id],
  );
  // App keys this component by project id, so state starts fresh per project.
  useEffect(() => {
    void load();
  }, [load]);

  // Notes added outside the app (dashboard, seed) or before an embed-model change have no
  // embeddings yet. Leads/execs fix that just by opening this tab.
  useEffect(() => {
    if (!canWrite) return;
    inBackground('note backfill', () =>
      backfillNoteIndex(
        { supabase, embedder: ollama(), embedModel: config.embedModel },
        project.id,
      ),
    );
  }, [canWrite, config.embedModel, project.id]);

  const save = async (d: Draft) => {
    setError(null);
    try {
      const saved = await saveNote({ ...d, project_id: project.id }, session!.user.id);
      setEditing(null);
      await load();
      // Re-embed so the assistant can find the new text.
      inBackground('note', () =>
        reindexNote({ supabase, embedder: ollama(), embedModel: config.embedModel }, saved),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const facts: [string, React.ReactNode][] = [
    ['Client', project.client_name ?? '—'],
    ['Semester', project.semester.name],
    [
      'Status',
      <Badge
        key="s"
        className="capitalize"
        variant={project.status === 'active' ? 'success' : 'neutral'}
      >
        {project.status}
      </Badge>,
    ],
    [
      'Drive folder',
      project.drive_folder_id ? (
        <span key="d" className="inline-flex items-center gap-1">
          <FolderOpen className="size-3.5 text-muted" aria-hidden />
          Linked
        </span>
      ) : (
        <span key="d" className="text-muted" title="An exec can link the project’s Drive folder">
          Not linked yet
        </span>
      ),
    ],
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-6">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-border bg-subtle/60 p-4 sm:grid-cols-4">
        {facts.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              {k}
            </dt>
            <dd className="mt-1 truncate text-ui font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold tracking-tight">Project notes</h2>
          <p className="text-ui text-muted">
            The assistant reads these when answering questions about this project.
          </p>
        </div>
        {canWrite && !editing && (
          <Button
            variant="primary"
            onClick={() => setEditing({ title: '', body: '', category: 'overview' })}
          >
            <Plus /> Add note
          </Button>
        )}
      </div>
      {!canWrite && (
        <p className="-mt-3 flex items-center gap-1.5 text-xs text-muted">
          <Lock className="size-3.5" aria-hidden />
          Read only. Only this project’s PM/SCs and execs can edit notes.
        </p>
      )}
      {error && <ErrorState title="Couldn’t update notes" description={error} />}
      {editing && !editing.id && (
        <NoteEditor draft={editing} onCancel={() => setEditing(null)} onSave={save} />
      )}
      {!notes && !error && (
        <div className="space-y-3" aria-label="Loading notes">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-28 w-full rounded-lg" />
          <Skeleton className="h-20 w-full rounded-lg" />
        </div>
      )}
      {notes?.length === 0 && !editing && (
        <EmptyState
          compact
          icon={NotebookPen}
          title="No notes yet"
          description={
            canWrite
              ? 'Add the engagement overview, scope and key contacts so the assistant has context.'
              : 'Your PM or SC can add the engagement overview, scope and key contacts here.'
          }
          action={
            canWrite && (
              <Button onClick={() => setEditing({ title: '', body: '', category: 'overview' })}>
                <Plus /> Add the first note
              </Button>
            )
          }
        />
      )}
      {notes &&
        groupByCategory(notes).map((g) => (
          <section key={g.value} aria-labelledby={`cat-${g.value}`}>
            <h3
              id={`cat-${g.value}`}
              className="mb-2 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase"
            >
              {g.label}
            </h3>
            <div className="space-y-3">
              {g.notes.map((n) =>
                editing?.id === n.id ? (
                  <NoteEditor
                    key={n.id}
                    draft={editing}
                    onCancel={() => setEditing(null)}
                    onSave={save}
                  />
                ) : (
                  <article
                    key={n.id}
                    className="group rounded-lg border border-border bg-surface p-4"
                  >
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <h4 className="text-sm font-semibold">{n.title}</h4>
                      {canWrite && (
                        <div className="-mt-1 -mr-1 flex gap-0.5 opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${n.title}`}
                            onClick={() =>
                              setEditing({
                                id: n.id,
                                title: n.title,
                                body: n.body,
                                category: n.category,
                              })
                            }
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete ${n.title}`}
                            onClick={() => setDeleting(n)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      )}
                    </div>
                    <CollapsibleText lines={16}>
                      <Markdown text={n.body} />
                    </CollapsibleText>
                    <div className="mt-3 text-[11px] text-muted">
                      Updated{' '}
                      <time dateTime={n.updated_at} title={new Date(n.updated_at).toLocaleString()}>
                        {relativeTime(n.updated_at)}
                      </time>
                    </div>
                  </article>
                ),
              )}
            </div>
          </section>
        ))}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.title ?? ''}”?`}
        description="The note is removed for everyone on the project, and the assistant stops using it."
        confirmLabel="Delete note"
        onConfirm={() =>
          deleting ? deleteNote(deleting.id).then(load, (e) => setError(String(e))) : undefined
        }
      />
    </div>
  );
}
