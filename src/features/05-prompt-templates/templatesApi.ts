import { supabase, type Tables } from '@/lib/supabase';

export type PromptTemplate = Tables<'prompt_templates'>;

/** Global templates + this project's templates (RLS filters to what the user can read). */
export async function listTemplates(projectId: string | null): Promise<PromptTemplate[]> {
  // projectId goes into a PostgREST filter string; only ever accept a UUID there.
  if (projectId && !/^[0-9a-f-]{36}$/i.test(projectId)) throw new Error('Invalid project id');
  let q = supabase.from('prompt_templates').select('*').order('title');
  q = projectId ? q.or(`scope.eq.global,project_id.eq.${projectId}`) : q.eq('scope', 'global');
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
}
