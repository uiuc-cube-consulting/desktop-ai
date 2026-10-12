import { Badge } from '@/components/ui/badge';
import type { ProjectRole } from '@/lib/types';

export type RoleKind = ProjectRole | 'exec' | 'readonly';

const LABEL: Record<RoleKind, string> = {
  exec: 'Exec',
  pm: 'PM',
  sc: 'SC',
  consultant: 'Consultant',
  readonly: 'Read only',
};

const HINT: Record<RoleKind, string> = {
  exec: 'Exec: can see and file chats in every project',
  pm: 'Project manager: can edit this project’s notes',
  sc: 'Senior consultant: can edit this project’s notes',
  consultant: 'Consultant on this project',
  readonly: 'You can read this project but aren’t on its team',
};

/** The user's role on a project (or Exec / Read only). Gold = exec, purple = lead. */
export function RoleBadge({ role, className }: { role: RoleKind; className?: string }) {
  const variant =
    role === 'exec'
      ? 'gold'
      : role === 'pm' || role === 'sc'
        ? 'brand'
        : role === 'readonly'
          ? 'outline'
          : 'neutral';
  return (
    <Badge variant={variant} className={className} title={HINT[role]}>
      {LABEL[role]}
    </Badge>
  );
}

export function roleLabel(role: RoleKind): string {
  return LABEL[role];
}
