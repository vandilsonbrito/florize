import { describe, expect, it } from 'vitest';
import { getNeighborIndex } from './get-neighbor-index';

describe('getNeighborIndex', () => {
  it.each([
    ['ArrowRight', 0, 1],
    ['ArrowRight', 1, 2],
    ['ArrowLeft', 2, 1],
    ['ArrowLeft', 1, 0],
  ])('DSYS-69 %s goes from %i to %i', (key, index, neighbor) => {
    expect(getNeighborIndex(index, 3, key)).toBe(neighbor);
  });

  it('DSYS-69 goes around the ends', () => {
    expect(getNeighborIndex(2, 3, 'ArrowRight')).toBe(0);
    expect(getNeighborIndex(0, 3, 'ArrowLeft')).toBe(2);
  });

  it('DSYS-69 stays in the only tab', () => {
    expect(getNeighborIndex(0, 1, 'ArrowRight')).toBe(0);
    expect(getNeighborIndex(0, 1, 'ArrowLeft')).toBe(0);
  });

  it.each(['ArrowUp', 'ArrowDown', 'Tab', 'Enter', 'a'])('DSYS-69 ignores the key %s', (key) => {
    expect(getNeighborIndex(1, 3, key)).toBeNull();
  });
});
