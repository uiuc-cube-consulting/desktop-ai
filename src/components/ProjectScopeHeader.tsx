import { Globe, Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { RoleBadge, type RoleKind } from './RoleBadge';

export interface ScopeProject {
  name: string;
  semesterName: string;
  hasDriveFolder: boolean;
}

/** What the AI will search for this chat. Mirrors retrievalScope() in features/02-rag. */
export function scopeDescription(project: ScopeProject | null): string {
  if (!project)
    return 'every project’s chats and notes (Drive isn’t searched in cross-project chats)';
  return project.hasDriveFolder
    ? `${project.name} chats, notes and Drive folder`
    : `${project.name} chats and notes`;
}

/**
 * Chat header: title, where the chat is filed, the user's role there, and what the AI searches.
 * `project = null` is an exec cross-project chat and is labelled distinctly (purple, globe).
 */
export function ProjectScopeHeader({
  title,
  project,
  role,
  onOpenProject,
  actions,
  className,
}: {
  /** Usually the chat title; pass an input while renaming. */
  title: ReactNode;
  project: ScopeProject | null;
  role?: RoleKind;
  onOpenProject?: () => void;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'flex items-start justify-between gap-4 border-b border-border px-6 py-3',
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="min-w-0 truncate text-sm font-semibold">{title}</h1>
        </div>
        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          {project ? (
            <button
              type="button"
              onClick={onOpenProject}
              disabled={!onOpenProject}
              className="max-w-64 truncate font-medium text-fg hover:underline disabled:no-underline"
              title="Open project info"
            >
              {project.semesterName} · {project.name}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-sm bg-brand-tint px-1.5 py-px font-semibold text-brand">
              <Globe className="size-3" aria-hidden />
              Cross-project · execs only
            </span>
          )}
          {role && <RoleBadge role={role} />}
          <span aria-hidden className="text-border-strong">
            |
          </span>
          <span className="inline-flex min-w-0 items-center gap-1">
            <Search className="size-3 shrink-0" aria-hidden />
            <span className="truncate">Searching: {scopeDescription(project)}</span>
          </span>
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </header>
  );
}
