// Core logic for file attachments: reading, budget fitting, formatting (#108).
// File text is kept only in memory — never in Supabase or on disk.
import { extractDocument } from '@/lib/native';
import { fitAttachments, type FittedAttachment } from '@/lib/pastedText';
import type { FileAttachment } from '@/lib/pastedText';

export { type FileAttachment };

export const FILE_MAX_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
export const FILE_MAX_COUNT = 5;

/** accept= string for <input type="file">. */
export const FORMAT_ACCEPT =
  '.pdf,.docx,.pptx,.xlsx,.txt,.md,' +
  'application/pdf,' +
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document,' +
  'application/vnd.openxmlformats-officedocument.presentationml.presentation,' +
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,' +
  'text/plain,text/markdown';

const MIME_TO_FORMAT: Record<string, 'pdf' | 'docx' | 'pptx' | 'xlsx'> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};

const TEXT_MIMES = new Set(['text/plain', 'text/markdown']);

const EXT_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  txt: 'text/plain',
  md: 'text/markdown',
};

/** Normalize a File's mime type (browsers leave it blank for some extensions). */
export function resolveMime(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXT_MIME[ext] ?? '';
}

export function isSupported(mime: string): boolean {
  return mime in MIME_TO_FORMAT || TEXT_MIMES.has(mime);
}

export function fileSizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** In-memory state for a chip being composed (not saved to DB). */
export type FileChipState =
  | { status: 'reading'; name: string; mime: string; size: number }
  | { status: 'ready'; name: string; mime: string; size: number; text: string }
  | { status: 'error'; name: string; mime: string; size: number; errorMessage: string };

/** In-memory file text, available only for the current session. */
export interface FileContext {
  name: string;
  mime: string;
  size: number;
  text: string;
}

/** DB-safe attachment built from a ready chip (no text field). */
export function chipToAttachment(chip: FileChipState & { status: 'ready' }): FileAttachment {
  return { kind: 'file', name: chip.name, mime: chip.mime, size: chip.size };
}

/** In-memory context from a ready chip. */
export function chipToContext(chip: FileChipState & { status: 'ready' }): FileContext {
  return { name: chip.name, mime: chip.mime, size: chip.size, text: chip.text };
}

/**
 * Read a File from the browser and return its text.
 * Returns '' for files with no text layer (e.g. a scanned PDF).
 * Throws for unsupported types.
 */
export async function extractFileText(file: File): Promise<string> {
  const mime = resolveMime(file);
  if (!isSupported(mime)) {
    throw new Error(`Unsupported file type: ${file.name}`);
  }
  if (TEXT_MIMES.has(mime)) {
    return file.text();
  }
  const format = MIME_TO_FORMAT[mime];
  if (!format) throw new Error(`Unsupported file type: ${file.name}`);
  const buffer = await file.arrayBuffer();
  return extractDocument(new Uint8Array(buffer), format);
}

/** A file context after the attachment budget has been applied. */
export interface FittedFileText extends FittedAttachment {
  name: string;
  mime: string;
  size: number;
}

/**
 * Share `maxChars` between file contexts in order, cutting at whole lines.
 * Re-uses the same logic as pasted-text fitting.
 */
export function fitFileTexts(files: FileContext[], maxChars: number): FittedFileText[] {
  const fittedItems = fitAttachments(
    files.map((fc) => ({ kind: 'pasted_text' as const, text: fc.text })),
    maxChars,
  );
  return fittedItems.map((fitted, i) => ({
    ...fitted,
    name: files[i]!.name,
    mime: files[i]!.mime,
    size: files[i]!.size,
  }));
}

/** What to tell the user about files that won't be read in full. Empty if all fit. */
export function fileWarnings(fitted: FittedFileText[]): string[] {
  const many = fitted.length > 1;
  return fitted.flatMap((f) => {
    if (!f.cut) return [];
    const which = many ? `"${f.name}"` : 'That file';
    if (!f.text) {
      return [`${which} won't be read: there's no room left for it in the model's context.`];
    }
    const used =
      'lines' in f.cut
        ? `the first ${f.cut.lines.toLocaleString('en-US')} of ${f.totalLines.toLocaleString('en-US')} lines`
        : `the first ${f.cut.chars.toLocaleString('en-US')} characters`;
    return [`${which} is too long for the model to read in full; ${used} will be used.`];
  });
}
