import { describe, expect, it } from 'vitest';
import {
  fileSizeLabel,
  fileWarnings,
  fitFileTexts,
  isSupported,
  resolveMime,
  type FileContext,
} from './fileAttachments';

const ctx = (text: string, name = 'test.txt', size?: number): FileContext => ({
  name,
  mime: 'text/plain',
  size: size ?? text.length,
  text,
});

const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i + 1}`).join('\n');

// ── fileSizeLabel ─────────────────────────────────────────────────────────────

describe('fileSizeLabel', () => {
  it('formats bytes', () => {
    expect(fileSizeLabel(512)).toBe('512 B');
  });

  it('formats kilobytes', () => {
    expect(fileSizeLabel(2048)).toBe('2 KB');
    expect(fileSizeLabel(1536)).toBe('2 KB'); // rounds up
  });

  it('formats megabytes', () => {
    expect(fileSizeLabel(1024 * 1024)).toBe('1.0 MB');
    expect(fileSizeLabel(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});

// ── isSupported ───────────────────────────────────────────────────────────────

describe('isSupported', () => {
  it('accepts known mimes', () => {
    expect(isSupported('application/pdf')).toBe(true);
    expect(
      isSupported('application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
    ).toBe(true);
    expect(
      isSupported('application/vnd.openxmlformats-officedocument.presentationml.presentation'),
    ).toBe(true);
    expect(isSupported('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe(
      true,
    );
    expect(isSupported('text/plain')).toBe(true);
    expect(isSupported('text/markdown')).toBe(true);
  });

  it('rejects unknown mimes', () => {
    expect(isSupported('image/png')).toBe(false);
    expect(isSupported('video/mp4')).toBe(false);
    expect(isSupported('')).toBe(false);
  });
});

// ── resolveMime ───────────────────────────────────────────────────────────────

describe('resolveMime', () => {
  it('uses the file type when present', () => {
    const f = new File([''], 'doc.pdf', { type: 'application/pdf' });
    expect(resolveMime(f)).toBe('application/pdf');
  });

  it('falls back to extension when type is blank', () => {
    // File constructed without a type defaults to '' in browsers.
    const f = new File([''], 'report.docx');
    expect(resolveMime(f)).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
  });

  it('handles markdown extension', () => {
    const f = new File([''], 'README.md');
    expect(resolveMime(f)).toBe('text/markdown');
  });

  it('returns empty string for unknown extension', () => {
    const f = new File([''], 'archive.xyz');
    expect(resolveMime(f)).toBe('');
  });
});

// ── fitFileTexts ──────────────────────────────────────────────────────────────

describe('fitFileTexts', () => {
  it('passes through files that fit', () => {
    const files = [ctx(lines(10), 'notes.txt')];
    const result = fitFileTexts(files, 10_000);
    expect(result).toHaveLength(1);
    expect(result[0]!.cut).toBeUndefined();
    expect(result[0]!.name).toBe('notes.txt');
    expect(result[0]!.text).toBe(lines(10));
  });

  it('carries name, mime and size through to the fitted result', () => {
    const files: FileContext[] = [
      { name: 'report.pdf', mime: 'application/pdf', size: 50_000, text: lines(5) },
    ];
    const [r] = fitFileTexts(files, 10_000);
    expect(r!.name).toBe('report.pdf');
    expect(r!.mime).toBe('application/pdf');
    expect(r!.size).toBe(50_000);
  });

  it('truncates at whole lines when text exceeds budget', () => {
    const big = lines(500);
    const [r] = fitFileTexts([ctx(big)], 200);
    expect(r!.cut).toBeDefined();
    expect(r!.text.length).toBeLessThanOrEqual(200);
  });

  it('marks later files as empty when budget is exhausted', () => {
    const big = lines(500);
    const small = lines(5);
    const result = fitFileTexts([ctx(big), ctx(small, 'small.txt')], 100);
    expect(result[0]!.cut).toBeDefined();
    expect(result[1]!.text).toBe('');
    expect(result[1]!.cut).toBeDefined();
  });

  it('returns empty when no files', () => {
    expect(fitFileTexts([], 10_000)).toEqual([]);
  });
});

// ── fileWarnings ──────────────────────────────────────────────────────────────

describe('fileWarnings', () => {
  it('is empty when all files fit', () => {
    const result = fitFileTexts([ctx(lines(5))], 10_000);
    expect(fileWarnings(result)).toEqual([]);
  });

  it('reports that a file was cut', () => {
    const result = fitFileTexts([ctx(lines(500))], 200);
    const warnings = fileWarnings(result);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/too long for the model to read in full/);
  });

  it('names the file when multiple files are present', () => {
    const result = fitFileTexts([ctx(lines(500), 'big.txt'), ctx(lines(5), 'small.txt')], 100);
    const warnings = fileWarnings(result);
    expect(warnings[0]).toMatch(/"big\.txt"/);
  });

  it('says "That file" for a single file', () => {
    const result = fitFileTexts([ctx(lines(500))], 200);
    expect(fileWarnings(result)[0]).toMatch(/^That file/);
  });

  it('reports when a file cannot fit at all', () => {
    const result = fitFileTexts([ctx(lines(500), 'a.txt'), ctx(lines(5), 'b.txt')], 50);
    const warnings = fileWarnings(result);
    const noop = warnings.find((w) => w.includes("won't be read"));
    expect(noop).toBeDefined();
    expect(noop).toMatch(/"b\.txt"/);
  });
});
