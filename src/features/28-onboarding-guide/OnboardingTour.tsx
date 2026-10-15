import { BookOpen, Lock, Quote, Users } from 'lucide-react';
import { useState, type ComponentType } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

// The copy must match docs/PRIVACY.md and docs/ACCESS_MODEL.md (the source of truth).
// Say "never sent to an AI company", not "never leaves your laptop": chats go to Supabase.
const STEPS: { icon: ComponentType<{ className?: string }>; title: string; body: string[] }[] = [
  {
    icon: Lock,
    title: 'The AI runs on this laptop',
    body: [
      'Your questions and client files are processed here, by the model in Ollama. They’re never sent to an AI company.',
      'Chats and project notes are saved to CUBE’s own database so your team can use them.',
    ],
  },
  {
    icon: Users,
    title: 'Your project team can read your chats',
    body: [
      'Every chat is filed under a project. Everyone on that project can read it, and so can this semester’s PMs and SCs and the execs.',
      'Only you can rename, continue or delete your chats. Treat them like any shared project document.',
    ],
  },
  {
    icon: BookOpen,
    title: 'Answers use your project’s knowledge',
    body: [
      'The assistant searches the project’s notes, its earlier chats and its Google Drive folder. Drive is searched with your own access, so it only finds files you can already open.',
      'PMs and SCs: good notes in Project info make every answer better.',
    ],
  },
  {
    icon: Quote,
    title: 'Check the sources',
    body: [
      'Answers cite their sources as [1], [2]. Click a number to see where it came from, and open the file before you rely on it. Small models can be wrong.',
      'Type / in the message box for templates: meeting notes, client emails, market sizing and more.',
    ],
  },
];

/** A short first-run walkthrough (#18). Skippable; re-open it from Settings → Show the tour. */
export function OnboardingTour({ open, onDone }: { open: boolean; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const s = STEPS[step]!;
  const last = step === STEPS.length - 1;
  const finish = () => {
    setStep(0);
    onDone();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && finish()}>
      <DialogContent
        className="sm:max-w-md"
        // Enter should advance the tour, so start on Next rather than Skip.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          document.getElementById('tour-next')?.focus();
        }}
      >
        <DialogHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-gold-tint">
            <s.icon className="size-5 text-gold-deep" aria-hidden />
          </div>
          <DialogTitle>{s.title}</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-2 text-sm leading-relaxed">
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </DialogDescription>
        </DialogHeader>
        <div
          className="flex justify-center gap-1.5 pt-1"
          aria-label={`Step ${step + 1} of ${STEPS.length}`}
        >
          {STEPS.map((x, i) => (
            <span
              key={x.title}
              className={cn('size-1.5 rounded-full', i === step ? 'bg-gold' : 'bg-border-strong')}
              aria-hidden
            />
          ))}
        </div>
        <DialogFooter className="sm:justify-between">
          <Button variant="ghost" onClick={finish}>
            Skip tour
          </Button>
          <div className="flex gap-2">
            {step > 0 && <Button onClick={() => setStep(step - 1)}>Back</Button>}
            <Button
              id="tour-next"
              variant="primary"
              onClick={() => (last ? finish() : setStep(step + 1))}
            >
              {last ? 'Start using CUBE AI' : 'Next'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
