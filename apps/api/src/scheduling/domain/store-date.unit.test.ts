import { describe, expect, it } from 'vitest';
import { getToday, isPastDate } from './store-date.js';

const SAO_PAULO = 'America/Sao_Paulo';
// 23h of 6 May in São Paulo.
const NOW = new Date('2027-05-07T02:00:00Z');

describe('date of the store', () => {
  it('AGEN-58 takes today from the time zone of the store', () => {
    expect(getToday(SAO_PAULO, NOW)).toBe('2027-05-06');
    expect(getToday('UTC', NOW)).toBe('2027-05-07');
  });

  it('AGEN-46 tells a date before today of the store from today and later', () => {
    expect(isPastDate('2027-05-05', SAO_PAULO, NOW)).toBe(true);
    expect(isPastDate('2027-05-06', SAO_PAULO, NOW)).toBe(false);
    expect(isPastDate('2027-05-07', SAO_PAULO, NOW)).toBe(false);
  });
});
