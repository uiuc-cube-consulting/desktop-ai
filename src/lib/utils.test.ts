import { describe, expect, it } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  it('keeps a text color next to the custom text-ui size', () => {
    expect(cn('text-ui', 'text-on-gold')).toBe('text-ui text-on-gold');
  });
  it('still lets a later size override an earlier one', () => {
    expect(cn('text-ui', 'text-sm')).toBe('text-sm');
  });
});
