import { ArrowUp, Lock, Paperclip, Slash, Square } from 'lucide-react';
import { useRef, useState, useMemo } from 'react';
import { Notice } from '@/components/ErrorState';
import { PastedTextChip } from '@/components/PastedTextChip';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import {
  ATTACHMENT_MAX_CHARS,
  fitAttachments,
  fitWarnings,
  shouldAttach,
  type PastedText,
} from '@/lib/pastedText';
import { useAutoGrow } from '@/lib/useAutoGrow';
import { cn } from '@/lib/utils';
import { DEFAULT_BUDGET } from '../02-rag/buildPrompt';
import {
  TemplateForm,
  TemplateMenu,
  type TemplateMenuHandle,
} from '../05-prompt-templates/TemplatePicker';
import { extractPlaceholders } from '../05-prompt-templates/templates';
import type { PromptTemplate } from '../05-prompt-templates/templatesApi';
import { AttachmentChip } from '../31-chat-attachments/AttachmentChip';
import {
  extractFileText,
  fileWarnings,
  fitFileTexts,
  resolveMime,
  isSupported,
  chipToContext,
  FORMAT_ACCEPT,
  FILE_MAX_SIZE_BYTES,
  FILE_MAX_COUNT,
  fileSizeLabel,
  type FileChipState,
  type FileContext,
} from '../31-chat-attachments/fileAttachments';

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
  onSend: (text: string, pastedAttachments: PastedText[], fileContexts: FileContext[]) => void;
  onStop: () => void;
}) {
  const [text, setText] = useState('');
  const [pastedAttachments, setPastedAttachments] = useState<PastedText[]>([]);
  const [fileChips, setFileChips] = useState<FileChipState[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [formFor, setFormFor] = useState<PromptTemplate | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<TemplateMenuHandle>(null);
  useAutoGrow(ref, text, 5);

  const readyFiles = fileChips.filter(
    (c): c is FileChipState & { status: 'ready' } => c.status === 'ready',
  );

  // Pre-send warnings for both pasted text and file attachments.
  const allWarnings = useMemo(() => {
    const fittedPaste = fitAttachments(pastedAttachments, DEFAULT_BUDGET.maxAttachmentChars);
    const usedByPaste = fittedPaste.reduce((sum, f) => sum + f.text.length, 0);
    const fittedFiles = fitFileTexts(
      readyFiles.map(chipToContext),
      DEFAULT_BUDGET.maxAttachmentChars - usedByPaste,
    );
    return [...fitWarnings(fittedPaste), ...fileWarnings(fittedFiles)];
  }, [pastedAttachments, readyFiles]);

  const slashQuery = text.startsWith('/') ? text.slice(1) : null;
  const showMenu = menuOpen || slashQuery !== null;
  const hasAnyFile = fileChips.length > 0;
  const stillReading = fileChips.some((c) => c.status === 'reading');

  const submit = () => {
    const t = text.trim();
    if (
      (!t && pastedAttachments.length === 0 && readyFiles.length === 0) ||
      busy ||
      disabled ||
      slashQuery !== null ||
      stillReading
    )
      return;
    onSend(t, pastedAttachments, readyFiles.map(chipToContext));
    setText('');
    setPastedAttachments([]);
    setFileChips([]);
  };

  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text/plain');
    if (!shouldAttach(pasted)) return;
    e.preventDefault();
    if (pasted.length > ATTACHMENT_MAX_CHARS) {
      toast.error('That paste is too long to attach', {
        description: `Paste up to ${ATTACHMENT_MAX_CHARS.toLocaleString('en-US')} characters at a time.`,
      });
      return;
    }
    setPastedAttachments((a) => [...a, { kind: 'pasted_text', text: pasted }]);
  };

  const addFiles = (files: File[]) => {
    const current = fileChips.length;
    const accepted: File[] = [];
    for (const file of files) {
      if (current + accepted.length >= FILE_MAX_COUNT) {
        toast.error('Too many files', {
          description: `Attach up to ${FILE_MAX_COUNT} files at a time.`,
        });
        break;
      }
      const mime = resolveMime(file);
      if (!isSupported(mime)) {
        toast.error(`Unsupported file: ${file.name}`, {
          description: 'Attach PDF, DOCX, PPTX, XLSX, TXT or MD files.',
        });
        continue;
      }
      if (file.size > FILE_MAX_SIZE_BYTES) {
        toast.error(`${file.name} is too large`, {
          description: `Files must be under ${fileSizeLabel(FILE_MAX_SIZE_BYTES)}.`,
        });
        continue;
      }
      accepted.push(file);
    }
    if (accepted.length === 0) return;

    for (const file of accepted) {
      const mime = resolveMime(file);
      const reading: FileChipState = { status: 'reading', name: file.name, mime, size: file.size };
      setFileChips((prev) => [...prev, reading]);

      extractFileText(file)
        .then((text) => {
          if (!text) {
            setFileChips((prev) =>
              prev.map((c) =>
                c.status === 'reading' && c.name === file.name && c.size === file.size
                  ? ({
                      status: 'error',
                      name: c.name,
                      mime: c.mime,
                      size: c.size,
                      errorMessage: 'No text found: scanned PDF?',
                    } satisfies FileChipState)
                  : c,
              ),
            );
          } else {
            setFileChips((prev) =>
              prev.map((c) =>
                c.status === 'reading' && c.name === file.name && c.size === file.size
                  ? ({
                      status: 'ready',
                      name: c.name,
                      mime: c.mime,
                      size: c.size,
                      text,
                    } satisfies FileChipState)
                  : c,
              ),
            );
          }
        })
        .catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : 'Could not read this file';
          setFileChips((prev) =>
            prev.map((c) =>
              c.status === 'reading' && c.name === file.name && c.size === file.size
                ? ({
                    status: 'error',
                    name: c.name,
                    mime: c.mime,
                    size: c.size,
                    errorMessage: msg,
                  } satisfies FileChipState)
                : c,
            ),
          );
        });
    }
  };

  const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) addFiles(files);
    e.target.value = ''; // reset so the same file can be re-attached
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length) addFiles(files);
  };

  const removeFileChip = (idx: number) => {
    setFileChips((prev) => prev.filter((_, i) => i !== idx));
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
            dragOver && 'border-gold ring-2 ring-gold/30',
            disabled && 'opacity-60',
          )}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          {(pastedAttachments.length > 0 || hasAnyFile) && (
            <div className="space-y-2 px-3 pt-3">
              <div className="flex flex-wrap gap-1.5">
                {pastedAttachments.map((a, i) => (
                  <PastedTextChip
                    key={`p-${i}-${a.text.length}`}
                    text={a.text}
                    index={pastedAttachments.length + fileChips.length > 1 ? i + 1 : undefined}
                    onRemove={() => setPastedAttachments((all) => all.filter((_, j) => j !== i))}
                  />
                ))}
                {fileChips.map((chip, i) => (
                  <AttachmentChip
                    key={`f-${i}-${chip.name}`}
                    name={chip.name}
                    mime={chip.mime}
                    size={chip.size}
                    reading={chip.status === 'reading'}
                    error={chip.status === 'error' ? chip.errorMessage : undefined}
                    onRemove={chip.status !== 'reading' ? () => removeFileChip(i) : undefined}
                  />
                ))}
              </div>
              {allWarnings.map((w) => (
                <Notice key={w} tone="warning">
                  {w}
                </Notice>
              ))}
            </div>
          )}
          <textarea
            ref={ref}
            rows={2}
            aria-label="Message"
            className="block w-full resize-none overflow-y-hidden bg-transparent px-4 pt-3 pb-1 text-sm leading-relaxed outline-none placeholder:text-muted focus-visible:outline-none"
            placeholder={
              dragOver
                ? 'Drop files here…'
                : disabled
                  ? 'Read only'
                  : projectName
                    ? `Ask about ${projectName}…`
                    : 'Ask across every project…'
            }
            value={text}
            disabled={disabled}
            onChange={(e) => setText(e.target.value)}
            onPaste={onPaste}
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
            <div className="flex items-center gap-1">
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
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted"
                disabled={disabled}
                aria-label="Attach file"
                title="Attach file (PDF, DOCX, PPTX, XLSX, TXT, MD)"
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip className="size-3.5" />
              </Button>
            </div>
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
                  disabled={
                    disabled ||
                    (!text.trim() && pastedAttachments.length === 0 && readyFiles.length === 0) ||
                    slashQuery !== null ||
                    stillReading
                  }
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
            ? `Saved to ${projectName}'s shared history so your team can find it later.`
            : 'Saved as an exec cross-project chat.'}
        </p>
      </div>
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept={FORMAT_ACCEPT}
        multiple
        onChange={onFileInput}
      />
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
