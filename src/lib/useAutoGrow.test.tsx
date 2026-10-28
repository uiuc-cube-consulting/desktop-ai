// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAutoGrow } from './useAutoGrow';

// jsdom has no layout: fake a 20px line height, 12px vertical padding and a content height
// of 20px per line of the value.
function Box({ value }: { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useAutoGrow(ref, value, 5);
  return <textarea ref={ref} value={value} readOnly aria-label="box" />;
}

function mount(value: string) {
  const view = render(<Box value={value} />);
  const el = view.getByLabelText('box') as HTMLTextAreaElement;
  return { el, rerender: (v: string) => view.rerender(<Box value={v} />) };
}

const style = {
  lineHeight: '20px',
  paddingTop: '6px',
  paddingBottom: '6px',
} as CSSStyleDeclaration;
const computed = vi.spyOn(window, 'getComputedStyle').mockReturnValue(style);
Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
  configurable: true,
  get(this: HTMLTextAreaElement) {
    return this.value.split('\n').length * 20 + 12;
  },
});
const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i}`).join('\n');

afterEach(() => {
  cleanup();
  computed.mockClear();
});

describe('useAutoGrow (#90)', () => {
  it('grows with the content', () => {
    const { el, rerender } = mount(lines(1));
    expect(el.style.height).toBe('32px');
    rerender(lines(3));
    expect(el.style.height).toBe('72px');
    expect(el.style.overflowY).toBe('hidden');
  });

  it('stops at 5 lines and scrolls inside', () => {
    const { el } = mount(lines(40));
    expect(el.style.height).toBe('112px'); // 5 × 20px + 12px padding
    expect(el.style.overflowY).toBe('auto');
  });

  it("doesn't re-measure while capped and only growing, but does when it shrinks", () => {
    const { el, rerender } = mount(lines(40));
    computed.mockClear();
    rerender(lines(40) + 'x');
    rerender(lines(41));
    expect(computed).not.toHaveBeenCalled();
    rerender(lines(2));
    expect(computed).toHaveBeenCalled();
    expect(el.style.height).toBe('52px');
    expect(el.style.overflowY).toBe('hidden');
  });
});
