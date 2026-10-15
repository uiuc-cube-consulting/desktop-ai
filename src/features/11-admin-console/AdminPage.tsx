import { ShieldCheck } from 'lucide-react';
import { ErrorState } from '@/components/ErrorState';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useSession } from '@/lib/session';
import { ConfigAdmin } from './ConfigAdmin';
import { PeopleAdmin } from './PeopleAdmin';
import { ProjectsAdmin } from './ProjectsAdmin';
import { SemestersAdmin } from './SemestersAdmin';

export type AdminTab = 'projects' | 'people' | 'semesters' | 'config';

const TABS: { value: AdminTab; label: string }[] = [
  { value: 'projects', label: 'Projects & teams' },
  { value: 'people', label: 'People' },
  { value: 'semesters', label: 'Semesters' },
  { value: 'config', label: 'App settings' },
];

/** Exec-only admin console (#1). The database enforces exec-only writes; this page just hides itself. */
export function AdminPage({ tab, onTab }: { tab: AdminTab; onTab: (t: AdminTab) => void }) {
  const { access } = useSession();
  if (!access.isExec) {
    return (
      <ErrorState
        layout="page"
        icon={ShieldCheck}
        tone="warning"
        title="Only execs can open Admin"
        description="Ask an exec if something about your projects or access needs to change."
      />
    );
  }
  return (
    <div className="flex h-full flex-col">
      <PageHeader
        eyebrow="Exec only"
        title="Admin"
        badges={<Badge variant="gold">Exec</Badge>}
        description="Who can sign in, which projects exist, who’s on each team, and which AI model everyone uses."
      >
        <Tabs value={tab} onValueChange={(v) => onTab(v as AdminTab)}>
          <TabsList variant="line" className="-mb-px">
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </PageHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'projects' ? (
          <ProjectsAdmin />
        ) : tab === 'people' ? (
          <PeopleAdmin />
        ) : tab === 'semesters' ? (
          <SemestersAdmin />
        ) : (
          <ConfigAdmin />
        )}
      </div>
    </div>
  );
}
