// Grow a <textarea> with its content up to `maxLines`, then scroll inside it (#90).
// Done in JS because `field-sizing: content` isn't available in every WebView we ship on.
import { useLayoutEffect, useRef, type RefObject } from 'react';

export function useAutoGrow(
  ref: RefObject<HTMLTextAreaElement | null>,
  value: string,
  maxLines = 5,
  { enabled = true }: { enabled?: boolean } = {},
): void {
  const last = useRef({ length: 0, capped: false });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    // Already at the cap and only getting longer: the height can't change, so skip the
    // re-measure (it lays out the whole text) on every keystroke.
    if (last.current.capped && value.length >= last.current.length) {
      last.current.length = value.length;
      return;
    }
    const style = getComputedStyle(el);
    const lineHeight = parseFloat(style.lineHeight) || 20;
    const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const max = lineHeight * maxLines + padding;
    el.style.height = 'auto';
    const capped = el.scrollHeight > max;
    el.style.height = `${capped ? max : el.scrollHeight}px`;
    el.style.overflowY = capped ? 'auto' : 'hidden';
    last.current = { length: value.length, capped };
  }, [ref, value, maxLines, enabled]);
}
