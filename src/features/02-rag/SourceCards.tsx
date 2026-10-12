import { openUrl } from '@tauri-apps/plugin-opener';
import { isTauri } from '@/lib/http';
import type { Source } from '@/lib/types';

export interface SourceNav {
  openChat: (chatId: string) => void;
  openProjectInfo: (projectId: string) => void;
}

function icon(s: Source) {
  return s.kind === 'chat' ? '💬' : s.kind === 'note' ? '📝' : '📄';
}

function kindLabel(s: Source) {
  return s.kind === 'chat' ? 'Project chat' : s.kind === 'note' ? 'Project note' : 'Google Drive';
}

export function SourceCards({
  sources,
  highlighted,
  nav,
}: {
  sources: Source[];
  highlighted?: number | null;
  nav: SourceNav;
}) {
  if (sources.length === 0) return null;
  const open = (s: Source) => {
    if (s.kind === 'chat') nav.openChat(s.chatId);
    else if (s.kind === 'note') nav.openProjectInfo(s.projectId);
    else if (isTauri()) void openUrl(s.url);
    else window.open(s.url, '_blank', 'noopener');
  };
  return (
    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {sources.map((s, i) => (
        <button
          type="button"
          key={i}
          id={`cite-${i + 1}`}
          onClick={() => open(s)}
          className={`rounded-md border p-2 text-left text-xs transition-colors hover:bg-slate-50 ${
            highlighted === i + 1
              ? 'border-cube-orange ring-2 ring-cube-orange/40'
              : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-1 font-medium text-slate-800">
            <span className="rounded bg-slate-100 px-1 font-mono">{i + 1}</span>
            <span>{icon(s)}</span>
            <span className="truncate">{s.title}</span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">{kindLabel(s)}</div>
          {s.kind === 'drive' && s.unsupported ? (
            <div className="mt-1 text-[11px] text-amber-700">
              Not yet supported: this file type can’t be read yet.
            </div>
          ) : (
            <div className="mt-1 line-clamp-2 text-slate-600">{s.snippet}</div>
          )}
        </button>
      ))}
    </div>
  );
}
