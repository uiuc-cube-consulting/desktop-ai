// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Message } from './chatApi';
import { MessageList } from './MessageList';

afterEach(cleanup);

const msg = (id: string, role: 'user' | 'assistant', content: string): Message =>
  ({ id, role, content, sources: [], attachments: [], model: null }) as unknown as Message;

const nav = { openChat: () => {}, openProjectInfo: () => {} };

function renderList(over: Partial<React.ComponentProps<typeof MessageList>> = {}) {
  render(
    <MessageList
      messages={[
        msg('u1', 'user', 'first question'),
        msg('a1', 'assistant', 'first answer'),
        msg('u2', 'user', 'second question'),
        msg('a2', 'assistant', 'second answer'),
      ]}
      streamText=""
      streamSources={[]}
      searching={false}
      answering={false}
      searchingLabel="notes"
      chatModel="m"
      nav={nav}
      lastAssistantFooter={<span>LATEST-FOOTER</span>}
      olderAnswerFooter={(id) => <span>OLDER-FOOTER-{id}</span>}
      {...over}
    />,
  );
}

describe('MessageList footers', () => {
  it('puts the latest footer on the latest answer and the older footer on the earlier ones', () => {
    renderList();
    expect(screen.getAllByText('LATEST-FOOTER')).toHaveLength(1);
    expect(screen.getAllByText(/^OLDER-FOOTER-/).map((e) => e.textContent)).toEqual([
      'OLDER-FOOTER-a1',
    ]);
  });

  it('shows no older footer when none is given', () => {
    renderList({ olderAnswerFooter: undefined });
    expect(screen.queryByText(/^OLDER-FOOTER-/)).toBeNull();
  });

  it('marks each answer as a hover group so its older footer can reveal on hover', () => {
    renderList();
    for (const a of screen.getAllByRole('article', { name: 'Assistant answer' })) {
      expect(a.className).toContain('group/answer');
    }
  });
});
