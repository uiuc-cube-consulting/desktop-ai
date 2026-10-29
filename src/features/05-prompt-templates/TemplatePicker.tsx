// Template list (opened by "/" in the composer or the Templates button) + placeholder form.
import { FileText } from 'lucide-react';
import { useEffect, useImperativeHandle, useState, type Ref } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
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
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import {
  extractPlaceholders,
  fillTemplate,
  isLongField,
  matchTemplates,
  placeholderLabel,
} from './templates';
import { listTemplates, type PromptTemplate } from './templatesApi';

/** Lets the composer drive the menu from its textarea (arrow keys + Enter). */
export interface TemplateMenuHandle {
  /** Returns true if the key was handled. */
  onKey: (key: string) => boolean;
}

export function TemplateMenu({
  projectId,
  query,
  onPick,
  onClose,
  ref,
}: {
  projectId: string | null;
  query: string;
  onPick: (t: PromptTemplate) => void;
  onClose: () => void;
  ref?: Ref<TemplateMenuHandle>;
}) {
  const [templates, setTemplates] = useState<PromptTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<string>('');
  useEffect(() => {
    void listTemplates(projectId).then(setTemplates, (e) => setError(String(e)));
  }, [projectId]);
  const shown = templates ? matchTemplates(templates, query) : [];
  const activeId = shown.some((t) => t.id === active) ? active : (shown[0]?.id ?? '');

  useImperativeHandle(ref, () => ({
    onKey: (key) => {
      const i = shown.findIndex((t) => t.id === activeId);
      if (key === 'ArrowDown' && shown.length) {
        setActive(shown[(i + 1) % shown.length]!.id);
        return true;
      }
      if (key === 'ArrowUp' && shown.length) {
        setActive(shown[(i - 1 + shown.length) % shown.length]!.id);
        return true;
      }
      if ((key === 'Enter' || key === 'Tab') && shown[i]) {
        onPick(shown[i]);
        return true;
      }
      return false;
    },
  }));

  return (
    <div className="absolute bottom-full left-0 z-20 mb-2 w-full overflow-hidden rounded-lg border border-border bg-popover shadow-pop">
      <div className="flex items-center justify-between border-b border-border px-3 py-1.5 text-xs text-muted">
        <span className="font-semibold text-fg">Prompt templates</span>
        <span className="flex items-center gap-2">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> choose
          </span>
          <span>
            <kbd>Enter</kbd> use
          </span>
          <button type="button" onClick={onClose} className="hover:text-fg">
            <kbd>Esc</kbd>
          </button>
        </span>
      </div>
      <Command shouldFilter={false} value={activeId} onValueChange={setActive} loop>
        <CommandList className="max-h-72">
          {error && <div className="p-3 text-ui text-danger">{error}</div>}
          {!templates && !error && (
            <div className="p-3">
              <Spinner label="Loading templates…" />
            </div>
          )}
          {templates && <CommandEmpty>No templates match “{query}”.</CommandEmpty>}
          {shown.length > 0 && (
            <CommandGroup>
              {shown.map((t) => (
                <CommandItem
                  key={t.id}
                  value={t.id}
                  onSelect={() => onPick(t)}
                  className="items-start gap-2.5 py-2"
                >
                  <FileText className="mt-0.5 text-muted" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-semibold">
                      {t.title}
                      {t.scope === 'project' && <Badge variant="brand">Project</Badge>}
                    </div>
                    {t.description && (
                      <div className="truncate text-xs text-muted">{t.description}</div>
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </div>
  );
}

export function TemplateForm({
  template,
  onInsert,
  onClose,
}: {
  template: PromptTemplate;
  onInsert: (text: string) => void;
  onClose: () => void;
}) {
  const fields = extractPlaceholders(template.body);
  const [values, setValues] = useState<Record<string, string>>({});
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onInsert(fillTemplate(template.body, values));
          }}
        >
          <DialogHeader>
            <DialogTitle>{template.title}</DialogTitle>
            <DialogDescription>
              {template.description ||
                'Fill in the blanks. You can edit the message before sending.'}{' '}
              Leave a field blank if it doesn’t apply.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="grid gap-4">
            {fields.map((f, i) => (
              <label key={f} className="grid gap-1.5">
                <span className="text-ui font-semibold">{placeholderLabel(f)}</span>
                {isLongField(f) ? (
                  <Textarea
                    autoFocus={i === 0}
                    rows={5}
                    value={values[f] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
                  />
                ) : (
                  <Input
                    autoFocus={i === 0}
                    value={values[f] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
                  />
                )}
              </label>
            ))}
          </DialogBody>
          <DialogFooter>
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary">
              Insert into message
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
