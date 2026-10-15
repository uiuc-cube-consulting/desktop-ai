import { describe, expect, it } from 'vitest';
import { isNearBottom, NEAR_BOTTOM_PX } from './useFollowBottom';

describe('isNearBottom', () => {
  const el = (scrollTop: number) => ({ scrollTop, scrollHeight: 2000, clientHeight: 600 });

  it('is true at the bottom and within the threshold', () => {
    expect(isNearBottom(el(1400))).toBe(true);
    expect(isNearBottom(el(1400 - NEAR_BOTTOM_PX))).toBe(true);
  });

  it('is false once the reader has scrolled up', () => {
    expect(isNearBottom(el(1400 - NEAR_BOTTOM_PX - 1))).toBe(false);
    expect(isNearBottom(el(0))).toBe(false);
  });

  it('treats content shorter than the view as at the bottom', () => {
    expect(isNearBottom({ scrollTop: 0, scrollHeight: 300, clientHeight: 600 })).toBe(true);
  });
});
