// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { MessageBubble } from './MessageBubble';

// jsdom has no layout: an element is "taller than its box" when it holds more than 10 lines.
const lineCount = (el: Element) => (el.textContent ?? '').split('\n').length;
const restore: (() => void)[] = [];
beforeAll(() => {
  for (const [prop, get] of [
    ['scrollHeight', (el: Element) => lineCount(el) * 20],
    ['clientHeight', (el: Element) => Math.min(lineCount(el), 10) * 20],
  ] as const) {
    const before = Object.getOwnPropertyDescriptor(HTMLElement.prototype, prop);
    Object.defineProperty(HTMLElement.prototype, prop, {
      configurable: true,
      get(this: HTMLElement) {
        return get(this);
      },
    });
    restore.push(() => before && Object.defineProperty(HTMLElement.prototype, prop, before));
  }
});
afterAll(() => restore.forEach((r) => r()));
afterEach(cleanup);

const transcript = Array.from({ length: 2_000 }, (_, i) => `[${i}] Jordan Lee (fake): line`).join(
  '\n',
);

describe('MessageBubble', () => {
  it('shows a short message as is, with no toggle', () => {
    render(<MessageBubble text="How many stores does Acme want?" />);
    expect(screen.getByText('How many stores does Acme want?')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Show more/ })).toBeNull();
  });

  it('collapses a 2,000-line message and only renders its start until opened', () => {
    const { container } = render(<MessageBubble text={transcript} />);
    const toggle = screen.getByRole('button', { name: /Show more/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    const body = container.querySelector('[data-collapsed]')!;
    expect(body.textContent!.length).toBeLessThanOrEqual(4_000);
    expect(body.textContent).not.toContain('[1999]');

    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: /Show less/ }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(container.textContent).toContain('[1999] Jordan Lee (fake): line');
    expect(container.querySelector('[data-collapsed]')).toBeNull();
  });

  it('puts attachments above the bubble', () => {
    render(<MessageBubble text="Action items?" attachments={<span>Pasted text chip</span>} />);
    const chip = screen.getByText('Pasted text chip');
    const text = screen.getByText('Action items?');
    expect(chip.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
