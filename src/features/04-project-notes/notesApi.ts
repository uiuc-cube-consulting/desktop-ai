import { supabase, type Enums, type Tables } from '@/lib/supabase';

export type Note = Tables<'project_notes'>;
export type NoteCategory = Enums<'note_category'>;

export const CATEGORIES: { value: NoteCategory; label: string; hint: string }[] = [
  {
    value: 'overview',
    label: 'Overview',
    hint: 'What the engagement is and what success looks like',
  },
  {
    value: 'client_context',
    label: 'Client context',
    hint: 'Industry, business model, history, constraints',
  },
  { value: 'scope', label: 'Scope', hint: 'In scope / out of scope, deliverables, timeline' },
  { value: 'decisions', label: 'Decisions', hint: 'What was decided, when, and why' },
  { value: 'contacts', label: 'Contacts', hint: 'Client contacts and meeting cadence' },
  { value: 'other', label: 'Other', hint: '' },
];

export async function listNotes(projectId: string): Promise<Note[]> {
  const { data, error } = await supabase
    .from('project_notes')
    .select('*')
    .eq('project_id', projectId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

export async function saveNote(
  input: { id?: string; project_id: string; title: string; body: string; category: NoteCategory },
  userId: string,
): Promise<Note> {
  const { id, ...fields } = input;
  const res = id
    ? await supabase.from('project_notes').update(fields).eq('id', id).select().single()
    : await supabase
        .from('project_notes')
        .insert({ ...fields, created_by: userId })
        .select()
        .single();
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export async function deleteNote(id: string): Promise<void> {
  const { error } = await supabase.from('project_notes').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/** Group notes by category, in CATEGORIES order, skipping empty groups. */
export function groupByCategory(notes: Note[]) {
  return CATEGORIES.map((c) => ({
    ...c,
    notes: notes.filter((n) => n.category === c.value),
  })).filter((g) => g.notes.length > 0);
}
