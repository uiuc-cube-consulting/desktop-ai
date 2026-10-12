// Gather everything the model should see for one question: project chats/notes (vector
// search in Supabase) + live Drive results. Both run in parallel; either can fail without
// breaking the answer.
import type { SupabaseClient } from '@supabase/supabase-js';
import { GoogleAuthExpiredError } from '@/lib/auth/google';
import type { AppConfig } from '@/lib/config';
import type { Database } from '@/lib/database.types';
import type { RetrievedContext } from '@/lib/types';
import { searchDrive, type DriveSearchDeps } from '../03-drive-search/driveSearch';
import { selectContexts } from './buildPrompt';
import { retrieveChunks, type Embedder } from './retrieve';
import { retrievalScope, type ScopeChat, type ScopeProject } from './retrievalScope';

export interface GatherResult {
  contexts: RetrievedContext[];
  /** Human-readable warnings to show above the answer (e.g. "Drive needs reconnecting"). */
  warnings: string[];
  driveAuthExpired: boolean;
}

export async function gatherContext(opts: {
  supabase: SupabaseClient<Database>;
  embedder: Embedder;
  config: AppConfig;
  chat: ScopeChat & { id?: string };
  project: ScopeProject | null;
  question: string;
  drive: DriveSearchDeps | null;
  signal?: AbortSignal;
}): Promise<GatherResult> {
  const scope = retrievalScope(opts.chat, opts.project);
  const warnings: string[] = [];
  let driveAuthExpired = false;

  const [chunks, driveResults] = await Promise.all([
    retrieveChunks({
      supabase: opts.supabase,
      embedder: opts.embedder,
      embedModel: opts.config.embedModel,
      question: opts.question,
      scope,
      matchCount: opts.config.retrievalMatchCount,
      excludeChatId: opts.chat.id,
    }).catch((e: unknown) => {
      warnings.push(
        `Couldn’t search project chats and notes: ${e instanceof Error ? e.message : String(e)}`,
      );
      return [];
    }),
    opts.drive && scope.driveFolderIds.length
      ? searchDrive(opts.drive, {
          question: opts.question,
          folderIds: scope.driveFolderIds,
          maxFiles: opts.config.driveMaxFiles,
          signal: opts.signal,
        }).catch((e: unknown) => {
          if (e instanceof GoogleAuthExpiredError) {
            driveAuthExpired = true;
            warnings.push(e.message);
          } else if (!(e instanceof DOMException && e.name === 'AbortError')) {
            warnings.push(
              `Couldn’t search Google Drive: ${e instanceof Error ? e.message : String(e)}`,
            );
          }
          return [];
        })
      : Promise.resolve([]),
  ]);

  return { contexts: selectContexts([...chunks, ...driveResults]), warnings, driveAuthExpired };
}
