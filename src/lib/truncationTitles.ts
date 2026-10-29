// Text cut off with `truncate` or `line-clamp-*` shows its full text on hover, everywhere,
// without each screen adding a `title`. Elements that set their own title keep it.
const AUTO = 'autoTitle';

function isClipped(el: HTMLElement): boolean {
  return el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
}

function clippable(el: HTMLElement): boolean {
  const s = getComputedStyle(el);
  const clamp = s.webkitLineClamp;
  return s.textOverflow === 'ellipsis' || (Boolean(clamp) && clamp !== 'none');
}

export function onPointerOver(e: Event): void {
  // The hovered element or a near ancestor (a truncated span inside a button, say).
  let el = e.target instanceof HTMLElement ? e.target : null;
  for (let i = 0; el && i < 3; i++, el = el.parentElement) {
    if (el.hasAttribute('title') && !el.dataset[AUTO]) return;
    if (!clippable(el)) continue;
    if (isClipped(el)) {
      el.title = (el.textContent ?? '').trim();
      el.dataset[AUTO] = '1';
    } else if (el.dataset[AUTO]) {
      el.removeAttribute('title');
      delete el.dataset[AUTO];
    }
    return;
  }
}

export function installTruncationTitles(doc: Document = document): () => void {
  doc.addEventListener('pointerover', onPointerOver, { capture: true, passive: true });
  return () => doc.removeEventListener('pointerover', onPointerOver, { capture: true });
}
