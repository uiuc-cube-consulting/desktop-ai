import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Teach tailwind-merge about our custom type size (`text-ui`, 13px, from tokens.css).
// Without this it thinks `text-ui` is a color and drops e.g. `text-on-gold` next to it.
const twMerge = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: ['ui'] }] } },
});

/** Join class names; later Tailwind classes win over earlier conflicting ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
