// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Textarea } from './textarea';

// jsdom has no layout: 20px lines, 16px padding, 20px of content per line of the value.
vi.spyOn(window, 'getComputedStyle').mockReturnValue({
  lineHeight: '20px',
  paddingTop: '8px',
  paddingBottom: '8px',
} as CSSStyleDeclaration);
Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
  configurable: true,
  get(this: HTMLTextAreaElement) {
    return this.value.split('\n').length * 20 + 16;
  },
});
const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i}`).join('\n');

afterEach(cleanup);

describe('Textarea', () => {
  it('grows to 5 lines, then scrolls', () => {
    render(<Textarea aria-label="t" value={lines(2_000)} readOnly />);
    const el = screen.getByLabelText('t') as HTMLTextAreaElement;
    expect(el.style.height).toBe('116px'); // 5 × 20px + 16px padding
    expect(el.style.overflowY).toBe('auto');
    expect(el.style.maxHeight).toBe('calc(5lh + 1rem + 2px)');
  });

  it('leaves a fixed-height area (the notes editor) alone', () => {
    render(<Textarea aria-label="t" autoGrow={false} value={lines(2_000)} readOnly />);
    const el = screen.getByLabelText('t') as HTMLTextAreaElement;
    expect(el.style.height).toBe('');
    expect(el.style.maxHeight).toBe('');
  });

  it('still forwards its ref', () => {
    let node: HTMLTextAreaElement | null = null;
    render(<Textarea aria-label="t" value="" readOnly ref={(n) => void (node = n)} />);
    expect(node).toBe(screen.getByLabelText('t'));
  });
});
