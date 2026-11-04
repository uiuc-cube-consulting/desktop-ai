// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { onPointerOver } from './truncationTitles';

// jsdom has no layout: give elements the sizes a real browser would.
function el(html: string, size: { scrollWidth: number; clientWidth: number }) {
  document.body.innerHTML = html;
  const node = document.body.firstElementChild as HTMLElement;
  node.style.textOverflow = 'ellipsis';
  Object.defineProperties(node, {
    scrollWidth: { configurable: true, get: () => size.scrollWidth },
    clientWidth: { configurable: true, get: () => size.clientWidth },
  });
  return node;
}

const hover = (target: Element) => onPointerOver({ target } as unknown as Event);

afterEach(() => {
  document.body.innerHTML = '';
});

describe('truncation titles', () => {
  it('shows the full text on hover when it is cut off', () => {
    const node = el('<span>averyveryverylongemail@illinois.edu</span>', {
      scrollWidth: 400,
      clientWidth: 120,
    });
    hover(node);
    expect(node.title).toBe('averyveryverylongemail@illinois.edu');
  });

  it('leaves text that fits alone', () => {
    const node = el('<span>Acme</span>', { scrollWidth: 40, clientWidth: 120 });
    hover(node);
    expect(node.hasAttribute('title')).toBe(false);
  });

  it('works when hovering an element inside the truncated one', () => {
    const node = el('<button><b>Long chat title that is cut off</b></button>', {
      scrollWidth: 400,
      clientWidth: 120,
    });
    hover(node.querySelector('b')!);
    expect(node.title).toBe('Long chat title that is cut off');
  });

  it('keeps a title the screen set itself', () => {
    const node = el('<span title="Open project info">Fall 2026 · Acme Retail Expansion</span>', {
      scrollWidth: 400,
      clientWidth: 120,
    });
    hover(node);
    expect(node.title).toBe('Open project info');
  });

  it('removes its title once the text fits again', () => {
    const size = { scrollWidth: 400, clientWidth: 120 };
    const node = el('<span>Some long name</span>', size);
    hover(node);
    expect(node.title).toBe('Some long name');
    size.clientWidth = 500;
    hover(node);
    expect(node.hasAttribute('title')).toBe(false);
  });
});
