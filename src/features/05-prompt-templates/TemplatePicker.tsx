// Template list (opened by "/" in the composer or the Templates button) + placeholder form.
import { useEffect, useState } from 'react';
import { Button, Modal } from '@/lib/ui';
import {
  extractPlaceholders,
  fillTemplate,
  isLongField,
  matchTemplates,
  placeholderLabel,
} from './templates';
import { listTemplates, type PromptTemplate } from './templatesApi';

export function TemplateMenu({
  projectId,
  query,
  onPick,
  onClose,
}: {
  projectId: string | null;
  query: string;
  onPick: (t: PromptTemplate) => void;
  onClose: () => void;
}) {
  const [templates, setTemplates] = useState<PromptTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void listTemplates(projectId).then(setTemplates, (e) => setError(String(e)));
  }, [projectId]);
  const shown = templates ? matchTemplates(templates, query) : [];
  return (
    <div className="absolute bottom-full left-0 mb-2 max-h-72 w-full overflow-y-auto rounded-md border border-slate-200 bg-white shadow-lg">
      <div className="flex items-center justify-between border-b px-3 py-1.5 text-xs text-slate-500">
        <span>Prompt templates</span>
        <button type="button" onClick={onClose} className="hover:text-slate-800">
          Esc
        </button>
      </div>
      {error && <div className="p-3 text-sm text-red-700">{error}</div>}
      {!templates && !error && <div className="p-3 text-sm text-slate-500">Loading…</div>}
      {templates && shown.length === 0 && (
        <div className="p-3 text-sm text-slate-500">No templates match “{query}”.</div>
      )}
      {shown.map((t) => (
        <button
          type="button"
          key={t.id}
          onClick={() => onPick(t)}
          className="block w-full px-3 py-2 text-left hover:bg-slate-50"
        >
          <div className="text-sm font-medium">
            {t.title}
            {t.scope === 'project' && (
              <span className="ml-2 rounded bg-slate-100 px-1 text-[10px] text-slate-500">
                project
              </span>
            )}
          </div>
          {t.description && <div className="text-xs text-slate-500">{t.description}</div>}
        </button>
      ))}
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
    <Modal title={template.title} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          onInsert(fillTemplate(template.body, values));
        }}
      >
        {template.description && <p className="text-sm text-slate-600">{template.description}</p>}
        {fields.map((f, i) => (
          <label key={f} className="block text-sm">
            <span className="mb-1 block font-medium">{placeholderLabel(f)}</span>
            {isLongField(f) ? (
              <textarea
                autoFocus={i === 0}
                rows={5}
                className="w-full rounded border border-slate-300 px-2 py-1"
                value={values[f] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
              />
            ) : (
              <input
                autoFocus={i === 0}
                className="w-full rounded border border-slate-300 px-2 py-1"
                value={values[f] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
              />
            )}
          </label>
        ))}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">
            Insert into message
          </Button>
        </div>
      </form>
    </Modal>
  );
}
