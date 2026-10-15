import { MoreHorizontal, Search, UserPlus, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';
import { Textarea } from '@/components/ui/textarea';
import { initials } from '@/lib/format';
import { useSession } from '@/lib/session';
import {
  addAllowed,
  listPeople,
  removeAllowed,
  setGrantExec,
  setProfileFlags,
  type Allowed,
  type Profile,
} from './adminApi';
import { parseEmailList } from './adminHelpers';
import { useLoad } from './useLoad';

interface Person {
  email: string;
  allowed: Allowed | null;
  profile: Profile | null;
}

type Confirm =
  | { kind: 'deactivate'; person: Person }
  | { kind: 'demote-self'; person: Person }
  | { kind: 'remove'; person: Person };

function StatusBadge({ p }: { p: Person }) {
  if (p.profile && !p.profile.active) return <Badge variant="danger">Deactivated</Badge>;
  if (p.profile) return <Badge variant="success">Signed in</Badge>;
  return <Badge variant="outline">Invited · not signed in yet</Badge>;
}

export function PeopleAdmin() {
  const session = useSession();
  const myId = session.session?.user.id;
  const { data, error, loading, reload } = useLoad(listPeople);
  const [query, setQuery] = useState('');
  const [emails, setEmails] = useState('');
  const [asExec, setAsExec] = useState<'member' | 'exec'>('member');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const people = useMemo<Person[]>(() => {
    if (!data) return [];
    const byEmail = new Map<string, Person>();
    for (const a of data.allowed)
      byEmail.set(a.email, { email: a.email, allowed: a, profile: null });
    for (const p of data.profiles) {
      const existing = byEmail.get(p.email);
      byEmail.set(p.email, { email: p.email, allowed: existing?.allowed ?? null, profile: p });
    }
    return [...byEmail.values()].sort((a, b) => a.email.localeCompare(b.email));
  }, [data]);

  const q = query.trim().toLowerCase();
  const shown = q
    ? people.filter(
        (p) => p.email.includes(q) || (p.profile?.full_name ?? '').toLowerCase().includes(q),
      )
    : people;
  const signedIn = people.filter((p) => p.profile).length;

  const run = async (fn: () => Promise<void>, done: string) => {
    try {
      await fn();
      toast.success(done);
      await Promise.all([reload(), session.refresh()]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const add = async () => {
    const { valid, invalid } = parseEmailList(emails);
    if (invalid.length) return setAddError(`Not email addresses: ${invalid.join(', ')}`);
    if (!valid.length) return setAddError('Paste at least one email address.');
    setAdding(true);
    setAddError(null);
    try {
      await addAllowed(valid, asExec === 'exec', myId ?? '');
      toast.success(
        valid.length === 1
          ? `${valid[0]} can now sign in`
          : `${valid.length} people can now sign in`,
        {
          description:
            'Also add them as Google test users (see SETUP.md), then share the install guide.',
        },
      );
      setEmails('');
      await reload();
    } catch (e) {
      setAddError(e instanceof Error ? e.message : String(e));
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-6">
      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="text-base font-semibold">Let people sign in</h2>
        <p className="mt-0.5 text-ui text-muted">
          Paste the Google account emails CUBE members will sign in with: one per line, or separated
          by commas. To also put them on a project, use{' '}
          <strong className="text-fg">Projects &amp; teams</strong>; you don’t need to wait for them
          to sign in.
        </p>
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <Textarea
            aria-label="Emails to allow"
            value={emails}
            rows={3}
            placeholder={'netid1@illinois.edu\nnetid2@illinois.edu'}
            onChange={(e) => {
              setEmails(e.target.value);
              setAddError(null);
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select value={asExec} onValueChange={(v) => setAsExec(v as 'member' | 'exec')}>
              <SelectTrigger className="w-44" aria-label="Access">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="member">As members</SelectItem>
                <SelectItem value="exec">As execs</SelectItem>
              </SelectContent>
            </Select>
            <Button type="submit" variant="primary" disabled={adding}>
              <UserPlus /> {adding ? 'Adding…' : 'Allow to sign in'}
            </Button>
          </div>
          {addError && <p className="text-xs text-danger">{addError}</p>}
        </form>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">People</h2>
            {data && (
              <p className="text-xs text-muted">
                {signedIn} signed in · {people.length - signedIn} invited, not signed in yet
              </p>
            )}
          </div>
          <div className="relative w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <Input
              aria-label="Search people"
              placeholder="Search by name or email"
              className="pl-8"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {error ? (
          <ErrorState
            title="Couldn’t load people"
            description={error}
            action={<Button onClick={() => void reload()}>Try again</Button>}
          />
        ) : loading && !data ? (
          <div className="space-y-2" aria-label="Loading people">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={Users}
            title={q ? 'Nobody matches that search' : 'Nobody can sign in yet'}
            description={q ? undefined : 'Add the first emails above.'}
          />
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {shown.map((p) => {
              const name = p.profile?.full_name || p.email;
              const isExec = p.profile ? p.profile.is_exec : Boolean(p.allowed?.grant_exec);
              const isMe = p.profile?.id === myId;
              return (
                <li key={p.email} className="flex items-center gap-3 px-4 py-2.5">
                  <Avatar className="size-7">
                    <AvatarFallback className="bg-subtle text-[11px] font-semibold">
                      {initials(name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-ui font-semibold">
                      {name}
                      {isMe && <span className="font-normal text-muted"> (you)</span>}
                    </div>
                    {p.profile?.full_name && (
                      <div className="truncate text-xs text-muted">{p.email}</div>
                    )}
                  </div>
                  {isExec && <Badge variant="gold">Exec</Badge>}
                  <StatusBadge p={p} />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon-sm" variant="ghost" aria-label={`Actions for ${p.email}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-60">
                      {p.profile ? (
                        <>
                          <DropdownMenuItem
                            onSelect={() =>
                              isMe && isExec
                                ? setConfirm({ kind: 'demote-self', person: p })
                                : void run(
                                    () => setProfileFlags(p.profile!.id, { is_exec: !isExec }),
                                    isExec
                                      ? `${name} is no longer an exec`
                                      : `${name} is now an exec`,
                                  )
                            }
                          >
                            {isExec ? 'Remove exec access' : 'Make exec'}
                          </DropdownMenuItem>
                          {p.profile.active ? (
                            <DropdownMenuItem
                              className="text-danger"
                              onSelect={() => setConfirm({ kind: 'deactivate', person: p })}
                            >
                              Deactivate…
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onSelect={() =>
                                void run(
                                  () => setProfileFlags(p.profile!.id, { active: true }),
                                  `${name} is active again`,
                                )
                              }
                            >
                              Reactivate
                            </DropdownMenuItem>
                          )}
                        </>
                      ) : (
                        <>
                          <DropdownMenuItem
                            onSelect={() =>
                              void run(
                                () => setGrantExec(p.email, !isExec),
                                isExec
                                  ? `${p.email} will join as a member`
                                  : `${p.email} will be an exec when they sign in`,
                              )
                            }
                          >
                            {isExec ? 'Join as a member instead' : 'Make exec when they sign in'}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-danger"
                            onSelect={() => setConfirm({ kind: 'remove', person: p })}
                          >
                            Remove invite…
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={
          confirm?.kind === 'deactivate'
            ? `Deactivate ${confirm.person.profile?.full_name || confirm.person.email}?`
            : confirm?.kind === 'demote-self'
              ? 'Remove your own exec access?'
              : `Remove the invite for ${confirm?.person.email}?`
        }
        description={
          confirm?.kind === 'deactivate'
            ? 'They’ll immediately lose access to every project, chat and note. Their chats stay in their projects. You can reactivate them later.'
            : confirm?.kind === 'demote-self'
              ? 'You’ll lose access to Admin straight away, and only another exec can give it back.'
              : 'They won’t be able to sign in, and any projects you lined up for them are dropped.'
        }
        confirmLabel={
          confirm?.kind === 'deactivate'
            ? 'Deactivate'
            : confirm?.kind === 'demote-self'
              ? 'Remove my exec access'
              : 'Remove invite'
        }
        onConfirm={async () => {
          if (!confirm) return;
          const p = confirm.person;
          const name = p.profile?.full_name || p.email;
          if (confirm.kind === 'deactivate')
            await run(
              () => setProfileFlags(p.profile!.id, { active: false }),
              `${name} is deactivated`,
            );
          else if (confirm.kind === 'demote-self')
            await run(
              () => setProfileFlags(p.profile!.id, { is_exec: false }),
              'You’re no longer an exec',
            );
          else await run(() => removeAllowed(p.email), `Removed the invite for ${p.email}`);
          setConfirm(null);
        }}
      />
    </div>
  );
}
