import { describe, expect, it } from 'vitest';
import { getNextStatus, ORDER_STATUSES } from './next-status.js';

// The paths of RN-17 that a person takes in the panel.
const PATHS = {
  delivery: [
    'confirmed > in_preparation',
    'in_preparation > ready',
    'ready > out_for_delivery',
    'out_for_delivery > completed',
  ],
  pickup: ['confirmed > in_preparation', 'in_preparation > ready', 'ready > completed'],
};

describe('the next status of an order', () => {
  it.each(['delivery', 'pickup'] as const)(
    'PEDI-40 has one step at most from each status of a %s',
    (fulfillment) => {
      const steps = ORDER_STATUSES.flatMap((from) => {
        const to = getNextStatus(from, fulfillment);
        return to ? [`${from} > ${to}`] : [];
      });

      expect(steps).toEqual(PATHS[fulfillment]);
    },
  );
});
