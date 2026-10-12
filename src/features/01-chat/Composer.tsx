import { ArrowUp, Lock, Slash, Square } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  TemplateForm,
  TemplateMenu,
  type TemplateMenuHandle,
} from '../05-prompt-templates/TemplatePicker';
import { extractPlaceholders } from '../05-prompt-templates/templates';
import type { PromptTemplate } from '../05-prompt-templates/templatesApi';

export function Composer({
  busy,
  disabled,
  projectId,
  projectName,
  onSend,
  onStop,
}: {
  busy: boolean;
  disabled?: boolean;
  projectId: string | null;
  projectName: string | null;
  onSend: (text: string) => void;
  onStop: () => void;
}) {
  const [text, setText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [formFor, setFormFor] = useState<PromptTemplate | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<TemplateMenuHandle>(null);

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

  const closeMenu = () => {
    setMenuOpen(false);
    if (slashQuery !== null) setText('');
  };

  return (
    <div className="bg-background px-6 pt-2 pb-4">
      <div className="relative mx-auto max-w-[720px]">
        {showMenu && (
          <TemplateMenu
            ref={menuRef}
            projectId={projectId}
            query={slashQuery ?? ''}
            onPick={pick}
            onClose={closeMenu}
          />
        )}
        <div
          className={cn(
            'rounded-xl border border-border-strong bg-surface transition-[border-color,box-shadow]',
            'focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30',
            disabled && 'opacity-60',
          )}
        >
          <textarea
            ref={ref}
            rows={Math.min(8, Math.max(2, text.split('\n').length))}
            aria-label="Message"
            className="block w-full resize-none bg-transparent px-4 pt-3 pb-1 text-sm leading-relaxed outline-none placeholder:text-muted focus-visible:outline-none"
            placeholder={
              disabled
                ? 'Read only'
                : projectName
                  ? `Ask about ${projectName}…`
                  : 'Ask across every project…'
            }
            value={text}
            disabled={disabled}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (showMenu && (slashQuery !== null || !text) && menuRef.current?.onKey(e.key)) {
                e.preventDefault();
                return;
              }
              if (e.key === 'Escape') closeMenu();
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
          />
          <div className="flex items-center justify-between gap-2 px-2 pb-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-muted"
              disabled={disabled}
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={showMenu}
            >
              <Slash className="size-3.5" /> Templates
            </Button>
            <div className="flex items-center gap-3">
              <span className="hidden text-[11px] text-muted md:inline">
                <kbd>Enter</kbd> to send · <kbd>Shift</kbd>+<kbd>Enter</kbd> new line
              </span>
              {busy ? (
                <Button size="sm" onClick={onStop} aria-label="Stop generating">
                  <Square className="size-3 fill-current" /> Stop
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="icon-sm"
                  aria-label="Send"
                  disabled={disabled || !text.trim() || slashQuery !== null}
                  onClick={submit}
                >
                  <ArrowUp />
                </Button>
              )}
            </div>
          </div>
        </div>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-muted">
          <Lock className="size-3" aria-hidden />
          Runs on this laptop.{' '}
          {projectName
            ? `Saved to ${projectName}’s shared history so your team can find it later.`
            : 'Saved as an exec cross-project chat.'}
        </p>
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
