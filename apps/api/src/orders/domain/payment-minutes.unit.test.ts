import { describe, expect, it } from 'vitest';
import { paymentMinutes } from './payment-minutes.js';

const ENDS_AT = new Date('2027-01-01T12:20:00.000Z');
/** A page asked for so long after an order whose places are held for 20 minutes. */
const after = (minutes: number, milliseconds = 0) =>
  paymentMinutes(ENDS_AT, new Date(ENDS_AT.getTime() - (20 - minutes) * 60_000 + milliseconds));

describe('time of a page of payment', () => {
  it('CHEC-38 gives at most 15 minutes, and ends 5 minutes before the reservation', () => {
    expect(after(0)).toBe(15);
    expect(after(0, -60_000)).toBe(15);
    expect(after(0, 1)).toBe(14);
    expect(after(4)).toBe(11);
  });

  it('CHEC-39 counts only whole minutes left', () => {
    expect(after(4, 1)).toBe(10);
  });

  it('CHEC-38 gives none when less than 10 minutes would be left', () => {
    expect(after(5)).toBe(10);
    expect(after(5, 1)).toBeNull();
    expect(after(20)).toBeNull();
  });
});
