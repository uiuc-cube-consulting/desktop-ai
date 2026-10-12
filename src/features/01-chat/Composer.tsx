import { useRef, useState } from 'react';
import { Button } from '@/lib/ui';
import { TemplateForm, TemplateMenu } from '../05-prompt-templates/TemplatePicker';
import { extractPlaceholders } from '../05-prompt-templates/templates';
import type { PromptTemplate } from '../05-prompt-templates/templatesApi';

export function Composer({
  busy,
  disabled,
  projectId,
  onSend,
  onStop,
}: {
  busy: boolean;
  disabled?: boolean;
  projectId: string | null;
  onSend: (text: string) => void;
  onStop: () => void;
}) {
  const [text, setText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [formFor, setFormFor] = useState<PromptTemplate | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);

  // "/" at the very start of an empty box opens the template menu; the rest filters it.
  const slashQuery = text.startsWith('/') ? text.slice(1) : null;
  const showMenu = menuOpen || slashQuery !== null;

  const submit = () => {
    const t = text.trim();
    if (!t || busy || disabled || slashQuery !== null) return;
    onSend(t);
    setText('');
  };

  const pick = (t: PromptTemplate) => {
    setMenuOpen(false);
    if (extractPlaceholders(t.body).length === 0) {
      setText(t.body);
      ref.current?.focus();
    } else {
      setText('');
      setFormFor(t);
    }
  };

  return (
    <div className="border-t border-slate-200 bg-white px-6 py-3">
      <div className="relative mx-auto max-w-3xl">
        {showMenu && (
          <TemplateMenu
            projectId={projectId}
            query={slashQuery ?? ''}
            onPick={pick}
            onClose={() => {
              setMenuOpen(false);
              if (slashQuery !== null) setText('');
            }}
          />
        )}
        <div className="flex items-end gap-2 rounded-lg border border-slate-300 p-2 focus-within:border-cube-navy">
          <textarea
            ref={ref}
            rows={Math.min(8, Math.max(1, text.split('\n').length))}
            className="flex-1 resize-none bg-transparent px-1 text-sm outline-none"
            placeholder={
              disabled ? 'Read only' : 'Ask about this project…   (type / for templates)'
            }
            value={text}
            disabled={disabled}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setMenuOpen(false);
                if (slashQuery !== null) setText('');
              }
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
          />
          <Button
            variant="ghost"
            disabled={disabled}
            onClick={() => setMenuOpen((o) => !o)}
            title="Prompt templates"
          >
            Templates
          </Button>
          {busy ? (
            <Button variant="danger" onClick={onStop}>
              Stop
            </Button>
          ) : (
            <Button
              variant="primary"
              disabled={disabled || !text.trim() || slashQuery !== null}
              onClick={submit}
            >
              Send
            </Button>
          )}
        </div>
        <div className="mt-1 text-[11px] text-slate-400">
          Runs on this laptop. Saved to this project’s shared history so your team can find it
          later.
        </div>
      </div>
      {formFor && (
        <TemplateForm
          template={formFor}
          onClose={() => setFormFor(null)}
          onInsert={(filled) => {
            setFormFor(null);
            setText(filled);
            ref.current?.focus();
          }}
        />
      )}
    </div>
  );
}
