// WHERE RETRIEVAL LOOKS. This is the single place that decides it (with match_chunks in SQL).
// It is a product decision, not a security boundary — RLS is the security boundary.
// See docs/DECISIONS.md "Retrieval scope".
//
// Current rule:
//   - A project chat retrieves from that project only (its chats + notes + its Drive folder),
//     for everyone, including PM/SCs and execs who could read more.
//   - An exec cross-project chat (project_id = null) retrieves from every project
//     (projectIds = null = "everything RLS lets me read"), and skips Drive (no single folder).
//
// To change it (e.g. let PMs pull from their other projects), change this function and its tests.

export interface ScopeChat {
  project_id: string | null;
}

export interface ScopeProject {
  id: string;
  drive_folder_id: string | null;
}

export interface RetrievalScope {
  /** null = all projects the user can read (RLS still applies). */
  projectIds: string[] | null;
  /** Drive folders to search. Empty = skip Drive. */
  driveFolderIds: string[];
}

export function retrievalScope(chat: ScopeChat, project: ScopeProject | null): RetrievalScope {
  if (chat.project_id === null) {
    return { projectIds: null, driveFolderIds: [] };
  }
  if (project && project.id !== chat.project_id) {
    throw new Error('retrievalScope: project does not match chat.project_id');
  }
  return {
    projectIds: [chat.project_id],
    driveFolderIds: project?.drive_folder_id ? [project.drive_folder_id] : [],
  };
}
