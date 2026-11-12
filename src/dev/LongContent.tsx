// DEV-ONLY: every component that can hold user text, fed a 2,000-line transcript and a long
// unbroken URL. e2e/long-content.spec.ts loads this at 1280×800 and checks that nothing
// escapes the window and every long area scrolls or collapses.
//   data-long="name"         a specimen; nothing inside may stick out sideways
//   data-long-scroll         must be a scroll container with more content than fits
//   data-long-collapse       must be collapsed behind "Show more"
//   data-long-dialog="name"  button that opens a dialog that must fit the window
import { MoreHorizontal, Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { CollapsibleText } from '@/components/CollapsibleText';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ErrorState, Notice } from '@/components/ErrorState';
import { Markdown } from '@/components/Markdown';
import { MessageBubble } from '@/components/MessageBubble';
import { PageHeader } from '@/components/PageHeader';
import { PastedTextChip } from '@/components/PastedTextChip';
import { ProjectScopeHeader } from '@/components/ProjectScopeHeader';
import { SourceCard } from '@/components/SourceCard';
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
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/sonner';
import { Textarea } from '@/components/ui/textarea';
import { FeedbackButtons } from '@/features/23-answer-feedback/FeedbackButtons';

const SPEAKERS = ['Jordan Lee (Acme, fake)', 'Priya (PM)', 'Sam (SC)', 'Cam (consultant)'];
const SAID = [
  'Let’s go through the site shortlist again before Tuesday.',
  'Campustown rents came in higher than expected, around $38 per square foot.',
  'Foot traffic counts for Downtown Urbana are in the shared sheet now.',
  'Can we get the revenue model to the client by end of week?',
];
const pad = (n: number) => String(n).padStart(2, '0');

/** A fake 2,000-line meeting transcript. */
export const LONG_TEXT = Array.from(
  { length: 2_000 },
  (_, i) =>
    `[${pad(Math.floor(i / 60) % 60)}:${pad(i % 60)}] ${SPEAKERS[i % 4]}: ${SAID[(i * 3) % 4]}`,
).join('\n');

/** A URL with no break opportunities, longer than any column. */
export const LONG_URL =
  'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_' +
  'averyveryverylongpathsegmentwithoutanybreaks'.repeat(6) +
  '?usp=sharing&resourcekey=0-' +
  'X'.repeat(80);

const LONG_FILE =
  'Acme_Retail_Weekly_Sync_Full_Transcript_Fall_2026_FINAL_v12_reviewed_by_PM_and_SC_' +
  'extra'.repeat(20) +
  '.docx';

const LONG_EMAIL = `averyveryverylongemailaddresswithoutanybreaks.${'x'.repeat(60)}@illinois.edu`;

// Markdown keeps line breaks inside a quote only with two trailing spaces.
const QUOTED = LONG_TEXT.split('\n')
  .map((l) => `> ${l}  `)
  .join('\n');
const ANSWER = `Here is what the meeting covered [1][2]. Folder: ${LONG_URL}

${QUOTED}

The file is \`${LONG_FILE}\`.

\`\`\`
${LONG_TEXT.split('\n').slice(0, 400).join('\n')} ${LONG_URL}
\`\`\``;

const NOTE = `Link: ${LONG_URL}\n\n${LONG_TEXT.split('\n').join('  \n')}`;

// The longest comment the database accepts (2,000 characters), starting with an unbroken URL.
const FEEDBACK_COMMENT = `${LONG_URL}\n${LONG_TEXT}`.slice(0, 2000);

function Specimen({ name, label, children }: { name: string; label: string; children: ReactNode }) {
  return (
    <div data-long={name} className="min-w-0 space-y-2">
      <div className="text-xs text-muted">{label}</div>
      {children}
    </div>
  );
}

export function LongContent() {
  const [confirm, setConfirm] = useState(false);
  const [area, setArea] = useState(LONG_TEXT);
  const [notes, setNotes] = useState(NOTE);
  const [field, setField] = useState(LONG_URL);
  return (
    <div className="space-y-8">
      <p className="max-w-2xl text-ui text-muted">
        Each component below gets a 2,000-line transcript and a URL with no spaces. Long areas
        scroll inside a capped height or collapse behind “Show more”; one-line text truncates and
        shows the rest on hover. Nothing should widen the page.
      </p>

      <Specimen name="dialogs" label="Dialogs: header and footer stay put, the body scrolls">
        <div className="flex flex-wrap gap-2">
          <Dialog>
            <DialogTrigger asChild>
              <Button data-long-dialog="body">Dialog with 2,000 lines</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Weekly sync transcript {LONG_FILE}</DialogTitle>
                <DialogDescription>{LONG_URL}</DialogDescription>
              </DialogHeader>
              <DialogBody data-long-scroll className="whitespace-pre-wrap">
                {LONG_TEXT}
              </DialogBody>
              <DialogFooter>
                <Button>Cancel</Button>
                <Button variant="primary">Save</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger asChild>
              <Button data-long-dialog="form">Form dialog with long fields</Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={(e) => e.preventDefault()}>
                <DialogHeader>
                  <DialogTitle>Client email draft</DialogTitle>
                  <DialogDescription>Fill in the blanks.</DialogDescription>
                </DialogHeader>
                <DialogBody data-long-scroll className="grid gap-4">
                  {['Recipient', 'Client', 'Purpose', 'Tone', 'Deadline', 'Sign-off'].map((f) => (
                    <label key={f} className="grid gap-1.5">
                      <span className="text-ui font-semibold">{f}</span>
                      <Input defaultValue={LONG_URL} />
                    </label>
                  ))}
                  {['Key points', 'Background', 'Open questions'].map((f) => (
                    <label key={f} className="grid gap-1.5">
                      <span className="text-ui font-semibold">{f}</span>
                      <Textarea rows={5} value={area} onChange={(e) => setArea(e.target.value)} />
                    </label>
                  ))}
                </DialogBody>
                <DialogFooter>
                  <Button>Cancel</Button>
                  <Button type="submit" variant="primary">
                    Insert into message
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          <Button data-long-dialog="confirm" variant="destructive" onClick={() => setConfirm(true)}>
            ConfirmDialog, long title
          </Button>
          <ConfirmDialog
            open={confirm}
            onOpenChange={setConfirm}
            title={`Delete “Weekly sync transcript ${LONG_FILE}”?`}
            description={LONG_TEXT.split('\n').slice(0, 300).join(' ')}
            onConfirm={() => undefined}
          />
          <span data-long-dialog="pasted">
            <PastedTextChip text={LONG_TEXT} />
          </span>
        </div>
      </Specimen>

      <Specimen name="bubble" label="MessageBubble: collapses after 10 lines">
        <div className="max-w-[768px]" data-long-collapse>
          <MessageBubble
            text={`Summarize this please. Source: ${LONG_URL}\n\n${LONG_TEXT}`}
            attachments={<PastedTextChip text={LONG_TEXT} />}
          />
        </div>
      </Specimen>

      <Specimen name="answer" label="Markdown answer: long quote collapses, code scrolls">
        <div className="max-w-[720px]" data-long-collapse>
          <Markdown text={ANSWER} sourceCount={2} />
        </div>
      </Specimen>

      <Specimen name="sources" label="SourceCard: long file name and snippet">
        <div className="grid max-w-[720px] gap-2 sm:grid-cols-2">
          <SourceCard
            n={1}
            source={{
              kind: 'note',
              noteId: 'n',
              projectId: 'p',
              title: `Weekly sync transcript ${LONG_FILE}`,
              snippet: LONG_TEXT.slice(0, 4000),
            }}
            projectName={`Long Content QA ${'Superlongprojectname'.repeat(4)}`}
          />
          <SourceCard
            n={2}
            source={{
              kind: 'drive',
              fileId: 'f',
              title: LONG_FILE,
              url: LONG_URL,
              mimeType: 'application/vnd.google-apps.document',
              snippet: `${LONG_URL} ${LONG_TEXT.slice(0, 4000)}`,
            }}
          />
        </div>
      </Specimen>

      <Specimen name="note" label="Project note (view): collapses after 16 lines">
        <article
          className="max-w-3xl rounded-lg border border-border bg-surface p-4"
          data-long-collapse
        >
          <h4 className="mb-1 text-sm font-semibold">Weekly sync transcript {LONG_FILE}</h4>
          <CollapsibleText lines={16}>
            <Markdown text={NOTE} />
          </CollapsibleText>
        </article>
      </Specimen>

      <Specimen name="fields" label="Textarea (5 lines, then scrolls), notes editor, Input">
        <div className="grid max-w-xl gap-3">
          <Textarea
            data-long-scroll
            aria-label="Long textarea"
            value={area}
            onChange={(e) => setArea(e.target.value)}
          />
          <Textarea
            data-long-scroll
            aria-label="Notes editor"
            autoGrow={false}
            className="h-80 resize-y font-mono text-ui"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <Input aria-label="Long input" value={field} onChange={(e) => setField(e.target.value)} />
        </div>
      </Specimen>

      <Specimen name="headers" label="Headers: one line each, description clamps to 2 lines">
        <div className="overflow-hidden rounded-lg border border-border">
          <ProjectScopeHeader
            title={`Long transcript check ${'Unbrokentitlewithoutanyspaces'.repeat(6)}`}
            project={{
              name: `Long Content QA ${'Superlongprojectname'.repeat(4)}`,
              semesterName: 'Fall 2026',
              hasDriveFolder: true,
            }}
            role="pm"
            onOpenProject={() => undefined}
            actions={
              <Button variant="ghost" size="icon-sm" aria-label="Chat actions">
                <MoreHorizontal />
              </Button>
            }
          />
        </div>
        <div className="overflow-hidden rounded-lg border border-border">
          <PageHeader
            eyebrow={`Fall 2026 · Long Client ${'Incorporated'.repeat(12)} (fake)`}
            title={`Long Content QA ${'Superlongprojectname'.repeat(4)}`}
            badges={<Badge variant="gold">Exec</Badge>}
            description={`${LONG_URL} ${LONG_TEXT}`}
            actions={
              <Button variant="primary">
                <Plus /> New chat in this project
              </Button>
            }
          />
        </div>
      </Specimen>

      <Specimen name="rows" label="List rows (admin, project chats): truncate, full text on hover">
        <ul className="max-w-2xl divide-y divide-border rounded-lg border border-border bg-surface">
          {[LONG_EMAIL, `${LONG_FILE} (a teammate’s chat)`].map((t) => (
            <li key={t} className="flex items-center gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="truncate text-ui font-semibold">{t}</div>
                <div className="truncate text-xs text-muted">{LONG_URL}</div>
              </div>
              <Badge variant="outline">Joins on first sign-in</Badge>
            </li>
          ))}
        </ul>
      </Specimen>

      <Specimen name="errors" label="ErrorState, Notice and toasts with long messages">
        <ErrorState
          title="Couldn’t save the project"
          description={`${LONG_URL} ${LONG_TEXT}`}
          action={<Button size="sm">Try again</Button>}
        />
        <Notice tone="warning">{LONG_URL}</Notice>
        <Button
          data-long-toast
          onClick={() =>
            toast.error(`Couldn’t reach ${LONG_URL}`, {
              description: LONG_TEXT.split('\n').slice(0, 200).join('\n'),
            })
          }
        >
          Long error toast
        </Button>
      </Specimen>

      <Specimen
        name="feedback"
        label="Answer feedback: a 2,000-character comment on a thumbs-down clips and wraps"
      >
        <FeedbackButtons
          status="ready"
          feedback={{ rating: -1, comment: FEEDBACK_COMMENT }}
          saving={false}
          saveError={null}
          locked={false}
          onRate={() => {}}
          onSaveComment={async () => true}
          onRetry={() => {}}
        />
      </Specimen>
    </div>
  );
}
