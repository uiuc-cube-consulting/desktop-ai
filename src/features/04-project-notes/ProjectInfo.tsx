// "Project info" tab: manual project notes by category. PM/SC on the project and execs can
// edit; everyone else who can see the project reads. The database enforces the same rule.
import { useCallback, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ollama } from '@/lib/ollama';
import { useSession, type Project } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { Button, ErrorNote, Spinner } from '@/lib/ui';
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
      className="space-y-2 rounded-lg border border-cube-navy/30 bg-slate-50 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        setSaving(true);
        void onSave(d).finally(() => setSaving(false));
      }}
    >
      <div className="flex gap-2">
        <input
          required
          maxLength={200}
          autoFocus
          placeholder="Title"
          className="flex-1 rounded border border-slate-300 px-2 py-1 text-sm"
          value={d.title}
          onChange={(e) => setD({ ...d, title: e.target.value })}
        />
        <select
          className="rounded border border-slate-300 px-2 py-1 text-sm"
          value={d.category}
          onChange={(e) => setD({ ...d, category: e.target.value as NoteCategory })}
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <textarea
        rows={10}
        placeholder={CATEGORIES.find((c) => c.value === d.category)?.hint || 'Markdown supported'}
        className="w-full rounded border border-slate-300 px-2 py-1 font-mono text-sm"
        value={d.body}
        onChange={(e) => setD({ ...d, body: e.target.value })}
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500">
          Markdown supported. Visible to everyone who can see this project.
        </span>
        <div className="flex gap-2">
          <Button onClick={onCancel}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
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

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-semibold">Project info</h2>
          <p className="text-sm text-slate-500">
            {project.client_name && <>{project.client_name} · </>}
            {project.semester.name} · {project.status}
          </p>
          {project.description && (
            <p className="mt-1 text-sm text-slate-700">{project.description}</p>
          )}
          <p className="mt-1 text-xs text-slate-500">
            Drive folder:{' '}
            {project.drive_folder_id ? (
              <span className="font-mono">{project.drive_folder_id}</span>
            ) : (
              'not linked yet (ask an exec)'
            )}
          </p>
        </div>
        {canWrite && !editing && (
          <Button
            variant="primary"
            onClick={() => setEditing({ title: '', body: '', category: 'overview' })}
          >
            Add note
          </Button>
        )}
      </div>
      {!canWrite && (
        <p className="text-xs text-slate-500">
          Only the project’s PM/SCs and execs can edit notes.
        </p>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {editing && !editing.id && (
        <NoteEditor draft={editing} onCancel={() => setEditing(null)} onSave={save} />
      )}
      {!notes && <Spinner label="Loading notes…" />}
      {notes?.length === 0 && !editing && (
        <p className="py-8 text-center text-sm text-slate-500">
          No notes yet.{' '}
          {canWrite
            ? 'Add the engagement overview, scope and key contacts so the assistant has context.'
            : ''}
        </p>
      )}
      {notes &&
        groupByCategory(notes).map((g) => (
          <section key={g.value}>
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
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
                  <article key={n.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex items-start justify-between">
                      <h4 className="font-medium">{n.title}</h4>
                      {canWrite && (
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            onClick={() =>
                              setEditing({
                                id: n.id,
                                title: n.title,
                                body: n.body,
                                category: n.category,
                              })
                            }
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => {
                              if (confirm(`Delete “${n.title}”?`))
                                void deleteNote(n.id).then(load, (e) => setError(String(e)));
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="prose-chat text-sm">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{n.body}</ReactMarkdown>
                    </div>
                    <div className="mt-2 text-[11px] text-slate-400">
                      Updated {new Date(n.updated_at).toLocaleString()}
                    </div>
                  </article>
                ),
              )}
            </div>
          </section>
        ))}
    </div>
  );
}
