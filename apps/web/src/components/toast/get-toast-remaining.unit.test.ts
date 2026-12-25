import { describe, expect, it } from 'vitest';
import { getToastRemaining } from './get-toast-remaining';

describe('getToastRemaining', () => {
  it('takes away the time on the screen since the count resumed', () => {
    expect(getToastRemaining(8_000, 1_000, 4_000)).toBe(5_000);
  });

  it('keeps what is left when the count stops and resumes twice', () => {
    const afterTheFirst = getToastRemaining(8_000, 0, 3_000);
    // Stopped from 3 to 60 seconds: that time does not count.
    const afterTheSecond = getToastRemaining(afterTheFirst, 60_000, 62_000);

    expect(afterTheFirst).toBe(5_000);
    expect(afterTheSecond).toBe(3_000);
  });

  it('keeps the last moment when the count stops at 7.9 seconds', () => {
    expect(getToastRemaining(8_000, 0, 7_900)).toBe(100);
  });

  it('is never negative', () => {
    expect(getToastRemaining(8_000, 0, 9_000)).toBe(0);
  });
});
