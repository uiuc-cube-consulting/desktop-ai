import { describe, expect, it } from 'vitest';
import type { Source } from '@/lib/types';
import { copyText } from './copyText';

const note: Source = {
  kind: 'note',
  noteId: 'note-1',
  projectId: 'proj-1',
  title: 'Engagement overview',
  snippet: '',
};

const chat: Source = {
  kind: 'chat',
  chatId: 'chat-1',
  projectId: 'proj-1',
  title: 'Kickoff call recap',
  snippet: '',
};

const drive: Source = {
  kind: 'drive',
  fileId: 'file-1',
  title: 'Q3 Deck',
  url: 'https://drive.google.com/file/d/file-1',
  mimeType: 'application/vnd.google-apps.presentation',
  snippet: '',
};

describe('copyText', () => {
  it('removes single and grouped citation markers', () => {
    expect(copyText('Revenue grew [1]. Costs fell [1, 3].')).toBe('Revenue grew. Costs fell.');
  });

  it('removes back-to-back markers', () => {
    expect(copyText('5 stores by 2028 [1][2].')).toBe('5 stores by 2028.');
  });

  it('returns just the cleaned text when there are no sources', () => {
    expect(copyText('Plain answer [1]')).toBe('Plain answer');
  });

  it('links Drive sources and lists notes and chats by title', () => {
    expect(copyText('Hi [1]', [note, chat, drive])).toBe(
      [
        'Hi',
        '',
        'Sources:',
        '- Engagement overview',
        '- Kickoff call recap',
        '- [Q3 Deck](https://drive.google.com/file/d/file-1)',
      ].join('\n'),
    );
  });

  it('keeps markdown links', () => {
    const md = 'See [the docs](https://example.com) for more.';
    expect(copyText(md)).toBe(md);
  });

  it('leaves inline and fenced code alone', () => {
    const md = 'Use `arr[1]` here:\n\n```ts\nconst x = arr[2];\n```';
    expect(copyText(md)).toBe(md);
  });

  it('keeps footnote definitions at the start of a line', () => {
    const md = 'See the note.\n[1]: https://example.com';
    expect(copyText(md)).toBe(md);
  });

  it('leaves numbers that are not citation markers', () => {
    expect(copyText('Item [123] and [a]')).toBe('Item [123] and [a]');
  });

  it('drops the (stopped) marker', () => {
    expect(copyText('Partial answer [1]\n\n_(stopped)_')).toBe('Partial answer');
  });
});
