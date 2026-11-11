// @vitest-environment jsdom
// #90: long pastes become attachment chips instead of freezing the message box.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { PastedText } from '@/lib/pastedText';
import type { FileContext } from '@/features/31-chat-attachments/fileAttachments';
import type { Message } from './chatApi';
import { Composer } from './Composer';
import { MessageList } from './MessageList';

vi.mock('../05-prompt-templates/templatesApi', () => ({ listTemplates: async () => [] }));

const notes = (n: number) =>
  Array.from(
    { length: n },
    (_, i) => `Line ${i + 1}: meeting notes about store sites, rent, foot traffic and next steps.`,
  ).join('\n');

function setup() {
  const onSend =
    vi.fn<(text: string, attachments: PastedText[], fileContexts: FileContext[]) => void>();
  render(
    <TooltipProvider>
      <Composer
        busy={false}
        projectId="p1"
        projectName="Acme Retail Expansion"
        onSend={onSend}
        onStop={() => undefined}
      />
    </TooltipProvider>,
  );
  const box = screen.getByLabelText('Message') as HTMLTextAreaElement;
  return { onSend, box };
}

/** Paste like the browser does; returns false if the app stopped the default insert. */
function paste(box: HTMLTextAreaElement, text: string): boolean {
  let notPrevented = true;
  act(() => {
    notPrevented = fireEvent.paste(box, { clipboardData: { getData: () => text } });
  });
  return notPrevented;
}

afterEach(cleanup);

describe('Composer pasting (#90)', () => {
  it('turns a 5,000-line paste into a chip without putting it in the box', () => {
    const { box } = setup();
    const t0 = performance.now();
    const inserted = paste(box, notes(5_000));
    const ms = performance.now() - t0;

    expect(inserted).toBe(false); // the browser never inserts it: that insert was the freeze
    expect(box.value).toBe('');
    expect(screen.getByRole('button', { name: /Pasted text, 5,000 lines/ })).toBeTruthy();
    expect(
      screen.getByText(/too long for the model to read in full; the first \d+ of 5,000/),
    ).toBeTruthy();
    expect(ms).toBeLessThan(1_000);
  });

  it('keeps typing fast with a big attachment (no re-measuring the paste per key)', () => {
    const { box } = setup();
    paste(box, notes(5_000));
    const t0 = performance.now();
    for (const ch of 'Summarise the action items') {
      fireEvent.change(box, { target: { value: box.value + ch } });
    }
    expect(box.value).toBe('Summarise the action items');
    expect(performance.now() - t0).toBeLessThan(1_000);
  });

  it('lets short pastes go into the box as usual', () => {
    const { box } = setup();
    expect(paste(box, notes(20))).toBe(true);
    expect(screen.queryByRole('button', { name: /Pasted text/ })).toBeNull();
  });

  it('attaches long single-line pastes too', () => {
    const { box } = setup();
    expect(paste(box, 'x'.repeat(2_500))).toBe(false);
    expect(screen.getByRole('button', { name: /Pasted text, 1 line/ })).toBeTruthy();
  });

  it('sends several attachments with a typed message, then clears both', () => {
    const { box, onSend } = setup();
    paste(box, notes(143));
    paste(box, notes(30));
    expect(screen.getByRole('button', { name: /Pasted text 1, 143 lines/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Pasted text 2, 30 lines/ })).toBeTruthy();

    fireEvent.change(box, { target: { value: 'What are the action items?' } });
    fireEvent.keyDown(box, { key: 'Enter' });

    expect(onSend).toHaveBeenCalledWith(
      'What are the action items?',
      [
        { kind: 'pasted_text', text: notes(143) },
        { kind: 'pasted_text', text: notes(30) },
      ],
      [],
    );
    expect(box.value).toBe('');
    expect(screen.queryByRole('button', { name: /Pasted text/ })).toBeNull();
  });

  it('can send pasted text with no typed message', () => {
    const { box, onSend } = setup();
    paste(box, notes(50));
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledWith('', [{ kind: 'pasted_text', text: notes(50) }], []);
  });

  it('removes an attachment with ×', () => {
    const { box } = setup();
    paste(box, notes(143));
    fireEvent.click(screen.getByRole('button', { name: 'Remove pasted text' }));
    expect(screen.queryByRole('button', { name: /Pasted text/ })).toBeNull();
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('previews the full text in a dialog', () => {
    const { box } = setup();
    paste(box, notes(143));
    fireEvent.click(screen.getByRole('button', { name: /Pasted text, 143 lines/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('143 lines · 11,045 characters')).toBeTruthy();
    expect(within(dialog).getByText(/Line 143: meeting notes/)).toBeTruthy();
  });
});

describe('MessageList shows pasted text as a chip (#90)', () => {
  it('collapses attachments in history and expands on click', () => {
    const message: Message = {
      id: 'm1',
      chat_id: 'c1',
      role: 'user',
      content: 'What are the action items?',
      sources: [],
      attachments: [{ kind: 'pasted_text', text: notes(143) }],
      model: null,
      created_at: '2026-10-28T00:00:00Z',
    };
    render(
      <TooltipProvider>
        <MessageList
          messages={[message]}
          streamText=""
          streamSources={[]}
          searching={false}
          answering={false}
          searchingLabel=""
          chatModel="qwen3:8b"
          nav={{ openChat: () => undefined, openProjectInfo: () => undefined }}
        />
      </TooltipProvider>,
    );
    expect(screen.getByText('What are the action items?')).toBeTruthy();
    expect(screen.queryByText(/Line 143/)).toBeNull(); // no wall of text
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Pasted text, 143 lines/ }));
    expect(within(screen.getByRole('dialog')).getByText(/Line 143/)).toBeTruthy();
  });
});
