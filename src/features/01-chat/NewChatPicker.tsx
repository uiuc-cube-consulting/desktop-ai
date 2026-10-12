import type { Project } from '@/lib/session';
import { Button, Modal } from '@/lib/ui';

/** Shown when a new chat's project isn't obvious (several projects, or an exec). */
export function NewChatPicker({
  projects,
  allowCrossProject,
  onPick,
  onClose,
}: {
  projects: Project[];
  allowCrossProject: boolean;
  onPick: (projectId: string | null) => void;
  onClose: () => void;
}) {
  return (
    <Modal title="Which project is this chat for?" onClose={onClose}>
      <p className="mb-3 text-sm text-slate-600">
        Chats are saved to a project so your team can find them later, and answers use that
        project’s notes, chats and Drive folder.
      </p>
      <div className="space-y-1">
        {projects.map((p) => (
          <button
            type="button"
            key={p.id}
            onClick={() => onPick(p.id)}
            className="flex w-full items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-50"
          >
            <span className="font-medium">{p.name}</span>
            <span className="text-xs text-slate-500">{p.semester.name}</span>
          </button>
        ))}
        {allowCrossProject && (
          <button
            type="button"
            onClick={() => onPick(null)}
            className="w-full rounded-md border border-dashed border-cube-orange px-3 py-2 text-left text-sm hover:bg-orange-50"
          >
            <span className="font-medium">Cross-project</span>
            <span className="ml-2 text-xs text-slate-500">Execs only · searches every project</span>
          </button>
        )}
      </div>
      <div className="mt-4 flex justify-end">
        <Button onClick={onClose}>Cancel</Button>
      </div>
    </Modal>
  );
}
