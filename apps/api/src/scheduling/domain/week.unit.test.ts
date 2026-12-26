import { describe, expect, it } from 'vitest';
import { diffWeek, endsAfterStart, findOverlap, type WeekWindow } from './week.js';

const window = (startsAt: string, endsAt: string, weekday = 6): WeekWindow => ({
  weekday,
  startsAt,
  endsAt,
  capacity: 10,
});

describe('rules of the week', () => {
  it.each([
    ['08:00', '12:00', '11:59', '13:00'],
    ['08:00', '12:00', '10:00', '14:00'],
    ['09:00', '10:00', '08:00', '12:00'],
    ['08:00', '12:00', '08:00', '12:00'],
  ])('AGEN-09 finds that %s to %s crosses %s to %s', (start, end, otherStart, otherEnd) => {
    const windows = [window('14:00', '16:00'), window(start, end), window(otherStart, otherEnd)];

    expect(findOverlap(windows)).toEqual([1, 2]);
  });

  it('AGEN-10 accepts times that touch, in any order', () => {
    const windows = [window('10:00', '12:00'), window('08:00', '10:00')];

    expect(findOverlap(windows)).toBeNull();
  });

  it('AGEN-11 accepts times that cross in different weekdays', () => {
    const windows = [window('08:00', '12:00', 5), window('10:00', '14:00', 6)];

    expect(findOverlap(windows)).toBeNull();
  });

  it.each([
    ['AGEN-12', '08:00', '08:00'],
    ['AGEN-12', '08:00', '07:59'],
    ['AGEN-89', '08:00', '00:00'],
  ])('%s refuses %s to %s', (_id, startsAt, endsAt) => {
    expect(endsAfterStart({ startsAt, endsAt })).toBe(false);
  });

  it.each([
    ['08:30', '10:15'],
    ['00:00', '00:01'],
    ['23:00', '23:59'],
  ])('AGEN-91 accepts %s to %s', (startsAt, endsAt) => {
    expect(endsAfterStart({ startsAt, endsAt })).toBe(true);
  });
});

describe('what a save changes in the week', () => {
  const morning = window('08:00', '12:00');
  const afternoon = window('14:00', '18:00');

  it('AGEN-23 finds nothing when the same week is saved', () => {
    expect(diffWeek([morning, afternoon], [afternoon, morning])).toEqual({
      removed: [],
      changed: [],
    });
  });

  it('AGEN-25 finds the time whose places changed', () => {
    const fewer = { ...morning, capacity: 5 };

    expect(diffWeek([morning, afternoon], [fewer, afternoon])).toEqual({
      removed: [],
      changed: [fewer],
    });
  });

  it('AGEN-103 takes another start, end or weekday as one time removed and one new', () => {
    for (const other of [
      window('09:00', '12:00'),
      window('08:00', '11:00'),
      window('08:00', '12:00', 0),
    ]) {
      expect(diffWeek([morning], [other])).toEqual({ removed: [morning], changed: [other] });
    }
  });
});
