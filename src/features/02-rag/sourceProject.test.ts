import { describe, expect, it } from 'vitest';
import type { Source } from '@/lib/types';
import { sourceProjectName } from './sourceProject';

const names = new Map([
  ['p1', 'Acme Retail Expansion'],
  ['p2', 'Beta Health'],
]);

const note: Source = {
  kind: 'note',
  noteId: 'n1',
  projectId: 'p1',
  title: 'Overview',
  snippet: '',
};
const chat = (projectId: string | null): Source => ({
  kind: 'chat',
  chatId: 'c1',
  projectId,
  title: 'Demographics',
  snippet: '',
});
const drive: Source = {
  kind: 'drive',
  fileId: 'f1',
  title: 'Sites',
  url: '#',
  mimeType: 'application/pdf',
  snippet: '',
};

describe('sourceProjectName', () => {
  it('looks up the project name for note and chat sources', () => {
    expect(sourceProjectName(note, names)).toBe('Acme Retail Expansion');
    expect(sourceProjectName(chat('p2'), names)).toBe('Beta Health');
  });

  it('returns undefined when no map is given (single-project chat)', () => {
    expect(sourceProjectName(note)).toBeUndefined();
  });

  it('returns undefined for a chat with no project', () => {
    expect(sourceProjectName(chat(null), names)).toBeUndefined();
  });

  it('returns undefined for a project missing from the map', () => {
    expect(sourceProjectName(chat('p9'), names)).toBeUndefined();
  });

  it('returns undefined for Drive sources, which have no projectId', () => {
    expect(sourceProjectName(drive, names)).toBeUndefined();
  });
});
