import { ChevronRight, Globe } from 'lucide-react';
import { RoleBadge, type RoleKind } from '@/components/RoleBadge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Project } from '@/lib/session';

/** Shown when a new chat's project isn't obvious (several projects, or an exec). */
export function NewChatPicker({
  projects,
  roleFor,
  allowCrossProject,
  onPick,
  onClose,
}: {
  projects: Project[];
  roleFor: (projectId: string) => RoleKind;
  allowCrossProject: boolean;
  onPick: (projectId: string | null) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Which project is this chat for?</DialogTitle>
          <DialogDescription>
            Chats are saved to a project so your team can find them later, and answers use that
            project’s notes, chats and Drive folder.
          </DialogDescription>
        </DialogHeader>
        <div className="-mx-1 max-h-[50vh] space-y-1 overflow-y-auto px-1">
          {projects.map((p) => (
            <button
              type="button"
              key={p.id}
              onClick={() => onPick(p.id)}
              className="group flex w-full items-center gap-3 rounded-md border border-border px-3 py-2.5 text-left transition-colors hover:border-border-strong hover:bg-hover"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{p.name}</span>
                <span className="block truncate text-xs text-muted">
                  {p.semester.name}
                  {p.client_name && <> · {p.client_name}</>}
                </span>
              </span>
              <RoleBadge role={roleFor(p.id)} />
              <ChevronRight className="size-4 text-muted group-hover:text-fg" aria-hidden />
            </button>
          ))}
          {allowCrossProject && (
            <button
              type="button"
              onClick={() => onPick(null)}
              className="group flex w-full items-center gap-3 rounded-md border border-dashed border-brand/40 bg-brand-tint/40 px-3 py-2.5 text-left transition-colors hover:bg-brand-tint"
            >
              <Globe className="size-4 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-brand">Cross-project chat</span>
                <span className="block text-xs text-muted">
                  Execs only · searches every project’s chats and notes
                </span>
              </span>
              <ChevronRight className="size-4 text-muted group-hover:text-fg" aria-hidden />
            </button>
          )}
        </div>
        <DialogFooter>
          <Button onClick={onClose}>Cancel</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
