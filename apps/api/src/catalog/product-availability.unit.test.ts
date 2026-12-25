import { describe, expect, it } from 'vitest';
import { resolveAvailability } from './product-availability.js';

describe('whether a saved product stays available', () => {
  it.each([
    [1, undefined, true, true],
    [1, undefined, false, false],
    [1, false, true, false],
    [1, true, false, true],
    [0, undefined, true, false],
    [0, true, true, false],
  ])(
    'PROD-35 with %i photos, asked %s and now %s, gives %s',
    (photoCount, requested, current, expected) => {
      expect(resolveAvailability(photoCount, requested, current)).toBe(expected);
    },
  );
});
