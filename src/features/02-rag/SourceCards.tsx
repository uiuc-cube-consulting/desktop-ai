import { openUrl } from '@tauri-apps/plugin-opener';
import { SourceCard } from '@/components/SourceCard';
import { isTauri } from '@/lib/http';
import type { Source } from '@/lib/types';
import { sourceProjectName } from './sourceProject';

export interface SourceNav {
  openChat: (chatId: string) => void;
  openProjectInfo: (projectId: string) => void;
}

/** DOM id of a source card, scoped to one message so citations in different answers don't collide. */
export function sourceCardId(scope: string, n: number): string {
  return `cite-${scope}-${n}`;
}

export function SourceCards({
  sources,
  scope,
  highlighted,
  nav,
  projectNames,
}: {
  sources: Source[];
  /** Usually the message id. */
  scope: string;
  highlighted?: number | null;
  nav: SourceNav;
  /** projectId → name. Pass only for cross-project chats; cards then show their project. */
  projectNames?: ReadonlyMap<string, string>;
}) {
  if (sources.length === 0) return null;
  const open = (s: Source) => {
    if (s.kind === 'chat') nav.openChat(s.chatId);
    else if (s.kind === 'note') nav.openProjectInfo(s.projectId);
    else if (s.kind === 'file') {
      // Attached files have no stored URL — the source card is informational only.
    } else if (isTauri()) void openUrl(s.url);
    else window.open(s.url, '_blank', 'noopener');
  };
  return (
    <section className="mt-4" aria-label="Sources">
      <h3 className="mb-2 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
        Sources
      </h3>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {sources.map((s, i) => (
          <SourceCard
            key={i}
            id={sourceCardId(scope, i + 1)}
            n={i + 1}
            source={s}
            projectName={sourceProjectName(s, projectNames)}
            highlighted={highlighted === i + 1}
            onOpen={() => open(s)}
          />
        ))}
      </div>
    </section>
  );
}
