import { describe, expect, it } from 'vitest';
import { readStartLimitSeconds } from '../start-limit.ts';

describe('time for the environment to start', () => {
  it.each([
    ['is not set', undefined],
    ['is empty', ''],
    ['is not a number', 'soon'],
    ['is zero', '0'],
  ])('FUND-08 waits 5 minutes when UP_TIMEOUT_SECONDS %s', (_case, value) => {
    expect(readStartLimitSeconds({ UP_TIMEOUT_SECONDS: value })).toBe(300);
  });

  it('FUND-08 waits the seconds of UP_TIMEOUT_SECONDS when it is set', () => {
    expect(readStartLimitSeconds({ UP_TIMEOUT_SECONDS: '20' })).toBe(20);
  });
});
