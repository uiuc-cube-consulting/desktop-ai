// App auto-update via tauri-plugin-updater. Bundles + latest.json are published by
// .github/workflows/release.yml to a public Supabase Storage bucket (see docs/RELEASING.md).
import { isTauri } from '@/lib/http';

export interface UpdateInfo {
  version: string;
  notes?: string;
  install: (onProgress?: (fraction: number | null) => void) => Promise<void>;
}

export async function checkForUpdate(): Promise<UpdateInfo | null> {
  if (!isTauri()) return null;
  const { check } = await import('@tauri-apps/plugin-updater');
  const update = await check();
  if (!update) return null;
  return {
    version: update.version,
    notes: update.body ?? undefined,
    install: async (onProgress) => {
      let total = 0;
      let done = 0;
      await update.downloadAndInstall((e) => {
        if (e.event === 'Started') total = e.data.contentLength ?? 0;
        if (e.event === 'Progress') {
          done += e.data.chunkLength;
          onProgress?.(total ? done / total : null);
        }
      });
      const { relaunch } = await import('@tauri-apps/plugin-process');
      await relaunch();
    },
  };
}
