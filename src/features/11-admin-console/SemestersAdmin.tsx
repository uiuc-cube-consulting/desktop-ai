import { CalendarRange, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';
import { useSession } from '@/lib/session';
import { listSemesters, saveSemester, setCurrentSemester, type Semester } from './adminApi';
import { useLoad } from './useLoad';

type Draft = { id?: string; name: string; starts_on: string; ends_on: string };

function formatRange(s: Semester) {
  const f = (d: string) =>
    new Date(`${d}T12:00:00`).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  return `${f(s.starts_on)} – ${f(s.ends_on)}`;
}

export function SemestersAdmin() {
  const session = useSession();
  const { data, error, loading, reload } = useLoad(listSemesters);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [makeCurrent, setMakeCurrent] = useState<Semester | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setFormError(null);
    try {
      await saveSemester({ ...draft, name: draft.name.trim() });
      toast.success(draft.id ? 'Semester updated' : `Created ${draft.name.trim()}`);
      setDraft(null);
      await Promise.all([reload(), session.refresh()]);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-6 py-6">
      <div className="flex items-start justify-between gap-4">
        <p className="max-w-lg text-ui text-muted">
          One semester is <strong className="text-fg">current</strong>. PMs and SCs on a current
          project can browse every project; past semesters stay readable to their teams.
        </p>
        <Button
          variant="primary"
          onClick={() => {
            setFormError(null);
            setDraft({ name: '', starts_on: '', ends_on: '' });
          }}
        >
          <Plus /> New semester
        </Button>
      </div>

      {error ? (
        <ErrorState
          title="Couldn’t load semesters"
          description={error}
          action={<Button onClick={() => void reload()}>Try again</Button>}
        />
      ) : loading && !data ? (
        <div className="space-y-2" aria-label="Loading semesters">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : data && data.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="No semesters yet"
          description="Create this semester first; projects belong to a semester."
        />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {data?.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {s.name}
                  {s.is_current && <Badge variant="gold">Current</Badge>}
                </div>
                <div className="text-xs text-muted">{formatRange(s)}</div>
              </div>
              {!s.is_current && (
                <Button size="sm" onClick={() => setMakeCurrent(s)}>
                  Make current
                </Button>
              )}
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Edit ${s.name}`}
                onClick={() => {
                  setFormError(null);
                  setDraft({ id: s.id, name: s.name, starts_on: s.starts_on, ends_on: s.ends_on });
                }}
              >
                <Pencil />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={draft !== null} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{draft?.id ? 'Edit semester' : 'New semester'}</DialogTitle>
            <DialogDescription>Dates are used to sort semesters in the sidebar.</DialogDescription>
          </DialogHeader>
          {draft && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <DialogBody className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-ui font-semibold">Name</span>
                  <Input
                    value={draft.name}
                    placeholder="Spring 2027"
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    required
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-ui font-semibold">Starts</span>
                    <Input
                      type="date"
                      value={draft.starts_on}
                      onChange={(e) => setDraft({ ...draft, starts_on: e.target.value })}
                      required
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-ui font-semibold">Ends</span>
                    <Input
                      type="date"
                      value={draft.ends_on}
                      onChange={(e) => setDraft({ ...draft, ends_on: e.target.value })}
                      required
                    />
                  </label>
                </div>
                {formError && <ErrorState title="Couldn’t save" description={formError} />}
              </DialogBody>
              <DialogFooter>
                <Button type="button" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Saving…' : draft.id ? 'Save' : 'Create semester'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={makeCurrent !== null}
        onOpenChange={(o) => !o && setMakeCurrent(null)}
        title={`Make ${makeCurrent?.name} the current semester?`}
        description="PM/SC browse access follows the current semester, so leads from the old semester lose browse access to other projects (they keep their own). Everyone sees the change on their next launch."
        confirmLabel="Make current"
        destructive={false}
        onConfirm={async () => {
          if (!makeCurrent) return;
          try {
            await setCurrentSemester(makeCurrent.id);
            toast.success(`${makeCurrent.name} is now the current semester`);
            setMakeCurrent(null);
            await Promise.all([reload(), session.refresh()]);
          } catch (e) {
            toast.error(e instanceof Error ? e.message : String(e));
          }
        }}
      />
    </div>
  );
}
