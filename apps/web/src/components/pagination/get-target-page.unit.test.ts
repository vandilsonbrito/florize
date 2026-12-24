import { describe, expect, it } from 'vitest';
import { getTargetPage } from './get-target-page';

describe('getTargetPage', () => {
  it('DSYS-70 gives the page that was asked for', () => {
    expect(getTargetPage(1, 3)).toBe(1);
    expect(getTargetPage(2, 3)).toBe(2);
    expect(getTargetPage(3, 3)).toBe(3);
  });

  it('DSYS-71 gives the first page instead of the one before it', () => {
    expect(getTargetPage(0, 3)).toBe(1);
  });

  it('DSYS-72 gives the last page instead of the one after it', () => {
    expect(getTargetPage(4, 3)).toBe(3);
  });

  it('stays in the only page', () => {
    expect(getTargetPage(0, 1)).toBe(1);
    expect(getTargetPage(2, 1)).toBe(1);
  });
});
