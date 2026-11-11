// DEV-ONLY UI gallery: every shared component and state, with fake data.
// Open http://localhost:1420/dev/ui while `npm run dev` (or `npm run tauri dev`) is running.
// main.tsx only loads this file when import.meta.env.DEV is true, so it never ships.
// Adding a shared component? Add it here too, so the next contributor finds it.
import {
  Bell,
  Check,
  FileQuestion,
  Inbox,
  MessageSquareText,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { CitationMarker } from '@/components/CitationMarker';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState, Notice } from '@/components/ErrorState';
import { Logo, LogoMark } from '@/components/Logo';
import { Markdown } from '@/components/Markdown';
import { PageHeader } from '@/components/PageHeader';
import { PastedTextChip } from '@/components/PastedTextChip';
import { AttachmentChip } from '@/features/31-chat-attachments/AttachmentChip';
import { fitAttachments, fitWarnings } from '@/lib/pastedText';
import { DEFAULT_BUDGET } from '@/features/02-rag/buildPrompt';
import { ProjectScopeHeader } from '@/components/ProjectScopeHeader';
import { ReadOnlyBanner } from '@/components/ReadOnlyBanner';
import { RoleBadge } from '@/components/RoleBadge';
import { SourceCard } from '@/components/SourceCard';
import { StatusPill } from '@/components/StatusPill';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Toaster, toast } from '@/components/ui/sonner';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { Source } from '@/lib/types';
import { LongContent } from './LongContent';

const TOKENS: [string, string][] = [
  ['--bg', 'bg-background'],
  ['--bg-subtle', 'bg-subtle'],
  ['--bg-subtle-hover', 'bg-subtle-hover'],
  ['--surface', 'bg-surface'],
  ['--bg-dark', 'bg-dark'],
  ['--bg-dark-2', 'bg-dark-2'],
  ['--fg', 'bg-fg'],
  ['--muted', 'bg-muted'],
  ['--border', 'bg-border'],
  ['--border-strong', 'bg-border-strong'],
  ['--gold', 'bg-gold'],
  ['--gold-soft', 'bg-gold-soft'],
  ['--gold-deep', 'bg-gold-deep'],
  ['--gold-text', 'bg-gold-text'],
  ['--gold-tint', 'bg-gold-tint'],
  ['--brand', 'bg-brand'],
  ['--brand-deep', 'bg-brand-deep'],
  ['--brand-tint', 'bg-brand-tint'],
  ['--lavender', 'bg-lavender'],
  ['--grey', 'bg-grey'],
  ['--danger', 'bg-danger'],
  ['--danger-tint', 'bg-danger-tint'],
  ['--success', 'bg-success'],
  ['--success-tint', 'bg-success-tint'],
];

const SOURCES: Source[] = [
  {
    kind: 'note',
    noteId: 'n1',
    projectId: 'p1',
    title: 'Engagement overview',
    snippet:
      'Acme wants to open 5 stores in Champaign-Urbana by 2028. Our job: pick neighborhoods.',
  },
  {
    kind: 'chat',
    chatId: 'c1',
    projectId: 'p1',
    title: 'Neighborhood demographics',
    snippet: 'Q: Which neighborhoods have the most households without a grocery store nearby?',
  },
  {
    kind: 'drive',
    fileId: 'f1',
    title: 'Store sites shortlist',
    url: '#',
    mimeType: 'application/vnd.google-apps.spreadsheet',
    snippet: 'Site | Sq ft | Rent | Foot traffic. Campustown 12,000 · Downtown Urbana 9,500 …',
  },
  {
    kind: 'drive',
    fileId: 'f2',
    title: 'Client kickoff deck.pdf',
    url: '#',
    mimeType: 'application/pdf',
    snippet: '',
    unsupported: true,
  },
];

const ANSWER = `Acme's goal is **5 stores in Champaign-Urbana by 2028** [1]. Two neighborhoods stand out [2][3].

| Neighborhood | Households | Nearest grocery |
|---|---|---|
| Campustown | 8,200 | 0.4 mi |
| Garden Hills | 3,100 | 1.6 mi |

Next steps:
1. Validate rents for the shortlisted sites
2. Draft the revenue model (\`year1_revenue.xlsx\`)

\`\`\`python
revenue = households * capture_rate * annual_spend
\`\`\``;

// Fake meeting notes for the pasted-text chip.
const PASTED_NOTES = Array.from(
  { length: 143 },
  (_, i) => `${i + 1}. Weekly sync: site shortlist, rent ranges and foot-traffic counts (fake).`,
).join('\n');
const PASTED_LONG = Array.from(
  { length: 1_200 },
  (_, i) => `${i + 1}. Interview transcript line (fake).`,
).join('\n');

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 border-t border-border py-8">
      <h2 className="mb-4 text-xl font-bold tracking-tight">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {label && <span className="w-36 shrink-0 text-xs text-muted">{label}</span>}
      {children}
    </div>
  );
}

function ThemeSwitch() {
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>('system');
  useEffect(() => {
    if (theme === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);
  return (
    <Tabs value={theme} onValueChange={(v) => setTheme(v as typeof theme)}>
      <TabsList>
        <TabsTrigger value="system">System</TabsTrigger>
        <TabsTrigger value="light">Light</TabsTrigger>
        <TabsTrigger value="dark">Dark</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}

const NAV = [
  ['tokens', 'Tokens'],
  ['type', 'Type'],
  ['buttons', 'Buttons'],
  ['forms', 'Forms'],
  ['pasted', 'Pasted text'],
  ['badges', 'Badges'],
  ['status', 'Status pill'],
  ['headers', 'Headers & banners'],
  ['answer', 'Answer & sources'],
  ['states', 'Empty / error / loading'],
  ['overlays', 'Overlays'],
  ['misc', 'Everything else'],
  ['long', 'Long content'],
] as const;

export function UiGallery() {
  const [hover, setHover] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [palette, setPalette] = useState(false);
  return (
    <div className="h-full overflow-y-auto bg-background">
      <header className="sticky top-0 z-10 flex h-12 items-center justify-between border-b border-border bg-background/90 px-6 backdrop-blur">
        <div className="flex items-center gap-3">
          <Logo />
          <Badge variant="gold">UI gallery · dev only</Badge>
        </div>
        <ThemeSwitch />
      </header>
      <div className="mx-auto flex max-w-6xl gap-10 px-6">
        <nav className="sticky top-12 hidden h-fit w-44 shrink-0 py-8 lg:block">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="block py-1 text-ui text-muted hover:text-fg">
              {label}
            </a>
          ))}
          <Separator className="my-3" />
          <a href="/" className="block py-1 text-ui text-brand hover:underline">
            ← Back to the app
          </a>
        </nav>
        <main className="min-w-0 flex-1 pb-24">
          <div className="py-8">
            <h1 className="text-2xl font-bold tracking-tight">CUBE UI gallery</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Everything in <code>src/components</code>, in every state. Build new screens from
              these pieces. Rules of thumb are in <code>docs/UI_GUIDELINES.md</code>.
            </p>
          </div>

          <Section id="tokens" title="Color tokens">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {TOKENS.map(([v, cls]) => (
                <div key={v} className="overflow-hidden rounded-md border border-border">
                  <div className={`h-12 ${cls}`} />
                  <div className="px-2 py-1.5">
                    <div className="font-mono text-[11px]">{v}</div>
                    <div className="text-[11px] text-muted">{cls}</div>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section id="type" title="Type scale (Archivo)">
            <div className="text-2xl font-bold tracking-tight">24 · Page title (text-2xl bold)</div>
            <div className="text-xl font-bold tracking-tight">
              20 · Section title (text-xl bold)
            </div>
            <div className="text-base font-semibold">16 · Subheading (text-base semibold)</div>
            <div className="text-sm">14 · Reading text: chat answers, notes (text-sm)</div>
            <div className="text-ui">13 · UI default: sidebar, buttons, menus (text-ui)</div>
            <div className="text-xs text-muted">12 · Meta, captions (text-xs text-muted)</div>
            <div className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              11 · Eyebrow / section label
            </div>
            <div className="font-mono text-xs">mono · model names, IDs (font-mono)</div>
          </Section>

          <Section id="buttons" title="Buttons">
            <Row label="variants">
              <Button variant="primary">Primary (one per screen)</Button>
              <Button>Secondary (default)</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="link">Link</Button>
            </Row>
            <Row label="sizes">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg" variant="primary">
                Large
              </Button>
              <Button size="icon" aria-label="Add">
                <Plus />
              </Button>
              <Button size="icon-sm" variant="ghost" aria-label="More">
                <MoreHorizontal />
              </Button>
              <Button size="icon-xs" variant="ghost" aria-label="Edit">
                <Pencil />
              </Button>
            </Row>
            <Row label="with icon / disabled">
              <Button variant="primary">
                <Plus /> New chat
              </Button>
              <Button disabled>Disabled</Button>
              <Button variant="primary" disabled>
                Disabled primary
              </Button>
            </Row>
          </Section>

          <Section id="forms" title="Forms">
            <div className="grid max-w-xl gap-3">
              <Input placeholder="Input" />
              <Input placeholder="Invalid input" aria-invalid />
              <Textarea placeholder="Textarea (Markdown supported)" />
              <Select defaultValue="overview">
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="overview">Overview</SelectItem>
                  <SelectItem value="scope">Scope</SelectItem>
                  <SelectItem value="contacts">Contacts</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </Section>

          <Section id="pasted" title="Pasted text (PastedTextChip)">
            <p className="max-w-2xl text-ui text-muted">
              A paste over 20 lines or 2,000 characters becomes a chip above the message box instead
              of going into it. Click to preview, × to remove. Chat history shows the same chip
              without ×.
            </p>
            <Row label="In the composer">
              <PastedTextChip text={PASTED_NOTES} onRemove={() => toast('Removed')} />
            </Row>
            <Row label="Several">
              <PastedTextChip text={PASTED_NOTES} index={1} onRemove={() => toast('Removed')} />
              <PastedTextChip text={PASTED_LONG} index={2} onRemove={() => toast('Removed')} />
            </Row>
            <Row label="In chat history">
              <PastedTextChip text={PASTED_NOTES} />
            </Row>
            <div className="max-w-xl">
              {fitWarnings(
                fitAttachments(
                  [{ kind: 'pasted_text', text: PASTED_LONG }],
                  DEFAULT_BUDGET.maxAttachmentChars,
                ),
              ).map((w) => (
                <Notice key={w} tone="warning">
                  {w}
                </Notice>
              ))}
            </div>
          </Section>

          <Section id="attachments" title="File attachments (AttachmentChip, issue 108)">
            <p className="max-w-2xl text-ui text-muted">
              Files attached from the laptop show reading / ready / error states in the composer.
              After reload they show "Not on this laptop" because the text is never stored.
            </p>
            <Row label="Reading">
              <AttachmentChip
                name="quarterly-report.pdf"
                mime="application/pdf"
                size={2 * 1024 * 1024}
                reading
              />
            </Row>
            <Row label="Ready (PDF / DOCX / XLSX / PPTX / TXT)">
              <AttachmentChip
                name="quarterly-report.pdf"
                mime="application/pdf"
                size={2 * 1024 * 1024}
                onRemove={() => undefined}
              />
              <AttachmentChip
                name="notes.docx"
                mime="application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                size={340 * 1024}
                onRemove={() => undefined}
              />
              <AttachmentChip
                name="data.xlsx"
                mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                size={80 * 1024}
                onRemove={() => undefined}
              />
              <AttachmentChip
                name="deck.pptx"
                mime="application/vnd.openxmlformats-officedocument.presentationml.presentation"
                size={5 * 1024 * 1024}
                onRemove={() => undefined}
              />
              <AttachmentChip
                name="README.md"
                mime="text/markdown"
                size={4096}
                onRemove={() => undefined}
              />
            </Row>
            <Row label="Error">
              <AttachmentChip
                name="scan.pdf"
                mime="application/pdf"
                size={1024 * 1024}
                error="No text found: scanned PDF?"
                onRemove={() => undefined}
              />
            </Row>
            <Row label="Not on this laptop (after reload)">
              <AttachmentChip
                name="quarterly-report.pdf"
                mime="application/pdf"
                size={2 * 1024 * 1024}
                unavailable
              />
            </Row>
            <Row label="Long filename (must truncate)">
              <AttachmentChip
                name="Weekly board meeting prep — Q4 planning — full transcript — final version — do not distribute.pdf"
                mime="application/pdf"
                size={4 * 1024 * 1024}
                onRemove={() => undefined}
              />
            </Row>
          </Section>

          <Section id="badges" title="Badges">
            <Row label="RoleBadge">
              <RoleBadge role="exec" />
              <RoleBadge role="pm" />
              <RoleBadge role="sc" />
              <RoleBadge role="consultant" />
              <RoleBadge role="readonly" />
            </Row>
            <Row label="Badge variants">
              <Badge>Neutral</Badge>
              <Badge variant="outline">Outline</Badge>
              <Badge variant="gold">Gold</Badge>
              <Badge variant="brand">Brand</Badge>
              <Badge variant="success">Success</Badge>
              <Badge variant="danger">Danger</Badge>
            </Row>
          </Section>

          <Section id="status" title="StatusPill (local model)">
            <Row label="ok">
              <StatusPill state="ok" model="qwen3:8b" />
            </Row>
            <Row label="loading">
              <StatusPill state="loading" model="qwen3:8b" progress={0.42} />
            </Row>
            <Row label="down">
              <StatusPill state="down" model="qwen3:8b" onFix={() => toast('Fix clicked')} />
            </Row>
            <Row label="checking / compact">
              <StatusPill state="checking" model="qwen3:8b" />
              <StatusPill state="ok" model="qwen3:8b" compact />
              <StatusPill state="loading" model="qwen3:8b" compact />
              <StatusPill state="down" model="qwen3:8b" compact />
            </Row>
          </Section>

          <Section id="headers" title="Headers & banners">
            <div className="overflow-hidden rounded-lg border border-border">
              <ProjectScopeHeader
                title="Which neighborhoods should Acme prioritize?"
                project={{
                  name: 'Acme Retail Expansion',
                  semesterName: 'Fall 2026',
                  hasDriveFolder: true,
                }}
                role="consultant"
                onOpenProject={() => undefined}
                actions={
                  <Button variant="ghost" size="icon-sm" aria-label="Chat actions">
                    <MoreHorizontal />
                  </Button>
                }
              />
            </div>
            <div className="overflow-hidden rounded-lg border border-border">
              <ProjectScopeHeader
                title="Pricing tier ideas"
                project={{
                  name: 'Brightside Health App',
                  semesterName: 'Fall 2026',
                  hasDriveFolder: false,
                }}
                role="readonly"
              />
              <ReadOnlyBanner>
                Cam Consultant’s chat. Only the person who started a chat can continue it.
              </ReadOnlyBanner>
            </div>
            <div className="overflow-hidden rounded-lg border border-border">
              <ProjectScopeHeader
                title="Themes across this semester’s projects"
                project={null}
                role="exec"
              />
            </div>
            <div className="overflow-hidden rounded-lg border border-border">
              <PageHeader
                eyebrow="Fall 2026 · Acme Retail (fake)"
                title="Acme Retail Expansion"
                badges={<RoleBadge role="pm" />}
                description="Market entry strategy for a Midwest grocery chain."
                actions={
                  <Button variant="primary">
                    <Plus /> New chat in this project
                  </Button>
                }
              >
                <Tabs defaultValue="chats">
                  <TabsList variant="line" className="-mb-px">
                    <TabsTrigger value="chats">Chats</TabsTrigger>
                    <TabsTrigger value="info">Project info</TabsTrigger>
                  </TabsList>
                </Tabs>
              </PageHeader>
            </div>
          </Section>

          <Section id="answer" title="Answer, citations & source cards">
            <div className="max-w-[720px]">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs">
                <span aria-hidden className="inline-block size-2 rounded-[2px] bg-gold" />
                <span className="font-semibold">CUBE AI</span>
                <span className="font-mono text-[11px] text-muted">qwen3:8b</span>
              </div>
              <Markdown text={ANSWER} sourceCount={3} onCiteHover={setHover} />
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {SOURCES.map((s, i) => (
                  <SourceCard
                    key={i}
                    n={i + 1}
                    source={s}
                    highlighted={hover === i + 1}
                    projectName={i === 2 ? 'Acme Retail Expansion' : undefined}
                  />
                ))}
              </div>
            </div>
            <Row label="CitationMarker">
              <span className="text-sm">
                Inline citation
                <CitationMarker n={1} />
                <CitationMarker n={12} />
              </span>
            </Row>
            <Row label="Streaming">
              <div className="max-w-[720px] flex-1">
                <Markdown text="The model is still writing this sentence" streaming />
              </div>
            </Row>
          </Section>

          <Section id="states" title="Empty, error and loading states">
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <EmptyState
                  compact
                  icon={MessageSquareText}
                  title="No chats in this project yet"
                  description="Chats filed here are shared with the project team."
                  action={
                    <Button variant="primary">
                      <Plus /> Start the first chat
                    </Button>
                  }
                />
              </Card>
              <Card>
                <EmptyState
                  compact
                  icon={FileQuestion}
                  title="No sources matched"
                  description="The answer uses general knowledge only."
                />
              </Card>
            </div>
            <ErrorState
              title="The local AI isn’t responding"
              description="Open the Ollama app on this laptop, then try again. Nothing was sent anywhere."
              action={<Button size="sm">Try again</Button>}
            />
            <ErrorState
              tone="warning"
              title="Google Drive access expired"
              description="Reconnect to search this project’s Drive folder again."
              action={<Button size="sm">Reconnect Google</Button>}
            />
            <ErrorState
              tone="offline"
              title="You’re offline"
              description="The model still runs locally, but chats can’t be saved until you reconnect."
            />
            <ErrorState
              tone="error"
              title="Can’t reach CUBE’s database"
              description="Check your internet connection."
              action={<Button size="sm">Try again</Button>}
            />
            <Notice tone="info">Version 0.2.0 is available.</Notice>
            <Notice tone="warning">Downloading qwen3:8b in the background (42%).</Notice>
            <Notice tone="success">Google Drive reconnected.</Notice>
            <Notice tone="error">Couldn’t save the note.</Notice>
            <Card className="p-0">
              <ErrorState
                layout="page"
                tone="warning"
                title="Your account doesn’t have access yet"
                description="Ask an exec to add your email to the allowlist, then sign in again."
                action={<Button>Sign out</Button>}
              />
            </Card>
            <Row label="Loading">
              <Spinner label="Searching Acme Retail chats and notes…" />
              <div className="w-48">
                <Progress value={0.42} />
              </div>
              <div className="w-48">
                <Progress value={null} />
              </div>
            </Row>
            <div className="max-w-md space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-4/5" />
            </div>
          </Section>

          <Section id="overlays" title="Dialogs, menus, tooltips, toasts">
            <Row>
              <Dialog>
                <DialogTrigger asChild>
                  <Button>Open dialog</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Which project is this chat for?</DialogTitle>
                    <DialogDescription>
                      Chats are saved to a project so your team can find them later.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <Button>Cancel</Button>
                    <Button variant="primary">Continue</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Button variant="destructive" onClick={() => setConfirm(true)}>
                <Trash2 /> ConfirmDialog
              </Button>
              <ConfirmDialog
                open={confirm}
                onOpenChange={setConfirm}
                title="Delete this chat?"
                description="It will be deleted for everyone on the project."
                onConfirm={() => void toast.success('Deleted (not really)')}
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button>
                    Dropdown <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem>
                    <Pencil /> Rename
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive">
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost">Hover for tooltip</Button>
                </TooltipTrigger>
                <TooltipContent>
                  Tooltips explain; they never hold the only copy of info.
                </TooltipContent>
              </Tooltip>
              <Button onClick={() => toast.success('Saved note')}>
                <Check /> Success toast
              </Button>
              <Button onClick={() => toast.error('Couldn’t reach the database')}>
                <Bell /> Error toast
              </Button>
            </Row>
            <Row label="Command">
              <Button onClick={() => setPalette(true)}>Open command palette</Button>
              <span className="text-xs text-muted">
                The / template picker uses the same Command list, docked above the composer.
              </span>
            </Row>
            <CommandDialog open={palette} onOpenChange={setPalette}>
              <CommandInput placeholder="Search templates…" />
              <CommandList>
                <CommandEmpty>No results.</CommandEmpty>
                <CommandGroup heading="Templates">
                  <CommandItem>Client email draft</CommandItem>
                  <CommandItem>Competitive analysis / SWOT</CommandItem>
                  <CommandItem>Market sizing outline</CommandItem>
                </CommandGroup>
              </CommandList>
            </CommandDialog>
          </Section>

          <Section id="misc" title="Everything else">
            <Row label="Logo">
              <Logo />
              <LogoMark />
            </Row>
            <Row label="Avatar">
              <Avatar>
                <AvatarFallback className="bg-fg text-[11px] font-semibold text-background">
                  PP
                </AvatarFallback>
              </Avatar>
              <Avatar className="size-6">
                <AvatarFallback className="bg-subtle text-[10px]">CC</AvatarFallback>
              </Avatar>
            </Row>
            <Row label="Tabs (default)">
              <Tabs defaultValue="a" className="w-80">
                <TabsList>
                  <TabsTrigger value="a">Chats</TabsTrigger>
                  <TabsTrigger value="b">Project info</TabsTrigger>
                </TabsList>
                <TabsContent value="a" className="text-ui text-muted">
                  Tab content
                </TabsContent>
              </Tabs>
            </Row>
            <Row label="Card">
              <Card className="w-80">
                <CardHeader>
                  <CardTitle>Card title</CardTitle>
                  <CardDescription>Hairline border, no heavy shadow.</CardDescription>
                </CardHeader>
                <CardContent className="text-ui">Body</CardContent>
              </Card>
            </Row>
            <Row label="ScrollArea">
              <ScrollArea className="h-24 w-64 rounded-md border border-border">
                <div className="p-3 text-ui">
                  {Array.from({ length: 12 }, (_, i) => (
                    <div key={i}>Chat title {i + 1}</div>
                  ))}
                </div>
              </ScrollArea>
            </Row>
            <Row label="kbd">
              <span className="text-ui text-muted">
                <kbd>Enter</kbd> send · <kbd>Shift</kbd>+<kbd>Enter</kbd> new line · <kbd>/</kbd>{' '}
                templates
              </span>
            </Row>
            <Row label="Icons">
              <span className="flex gap-3 text-muted">
                <Inbox className="size-4" />
                <MessageSquareText className="size-4" />
                <FileQuestion className="size-4" />
                <span className="text-xs">lucide-react only</span>
              </span>
            </Row>
          </Section>

          <Section id="long" title="Long content">
            <LongContent />
          </Section>
        </main>
      </div>
      <Toaster />
    </div>
  );
}
