import type { Source } from '@/lib/types';

/**
 * The project name to show on a source card, or undefined to show none.
 * Only chat and note sources know their project; Drive files don't carry a projectId.
 * Callers pass a map only for cross-project chats, so single-project chats stay uncluttered.
 */
export function sourceProjectName(
  source: Source,
  projectNames?: ReadonlyMap<string, string>,
): string | undefined {
  if (!projectNames || source.kind === 'drive' || source.kind === 'file' || !source.projectId)
    return undefined;
  return projectNames.get(source.projectId);
}
