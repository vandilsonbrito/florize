import { describe, expect, it } from 'vitest';
import { findFirst, getWeek, type AvailableDate, type AvailableWindow } from './availability.js';
import { addDays } from './store-date.js';

const TODAY = '2027-05-06';

const window = (changes: Partial<AvailableWindow> = {}): AvailableWindow => ({
  id: 'morning',
  startsAt: '10:00',
  endsAt: '12:00',
  vacancies: 5,
  isPastLeadTime: false,
  ...changes,
});

const date = (passed: number, ...windows: AvailableWindow[]): AvailableDate => ({
  date: addDays(TODAY, passed),
  isClosed: windows.length === 0,
  windows,
});

/** Today and the next days, all closed, as many as asked for. */
const closedDates = (length: number) => Array.from({ length }, (_, passed) => date(passed));

const ends = ({ days }: { days: AvailableDate[] }) => [days[0]!.date, days.at(-1)!.date];

describe('first time that fits an order', () => {
  it('HORA-04 takes a time with as many vacancies as the order, and not one with less', () => {
    const dates = [date(0, window({ vacancies: 2 })), date(1, window({ vacancies: 3 }))];

    expect(findFirst(dates, 2)?.date).toBe(TODAY);
    expect(findFirst(dates, 3)).toEqual({
      date: '2027-05-07',
      windowId: 'morning',
      startsAt: '10:00',
      endsAt: '12:00',
    });
  });

  it('HORA-69 passes over a time whose notice ended, in the same date too', () => {
    const late = window({ isPastLeadTime: true });
    const afternoon = window({ id: 'afternoon', startsAt: '14:00', endsAt: '18:00' });

    expect(findFirst([date(0, late, afternoon)], 1)).toMatchObject({ windowId: 'afternoon' });
  });

  it('HORA-70 finds nothing when no date has a time that fits', () => {
    const full = window({ vacancies: 0 });

    expect(findFirst([date(0), date(1, full)], 1)).toBeNull();
  });
});

describe('first time after another', () => {
  const morning = window();
  const afternoon = window({ id: 'afternoon', startsAt: '14:00', endsAt: '18:00' });
  const dates = [date(0, morning, afternoon), date(1, morning)];
  const after = (when: string) => findFirst(dates, 1, when);

  it('CHEC-49 takes the next one in the order of date and time', () => {
    expect(after(`${TODAY}T10:00`)).toMatchObject({ date: TODAY, windowId: 'afternoon' });
    expect(after(`${TODAY}T14:00`)).toMatchObject({ date: '2027-05-07', windowId: 'morning' });
    expect(after(`${TODAY}T09:59`)).toMatchObject({ date: TODAY, windowId: 'morning' });
  });

  it('CHEC-50 finds nothing after the last one', () => {
    expect(after('2027-05-07T10:00')).toBeNull();
  });
});

describe('group of 7 dates', () => {
  it('HORA-14 counts the groups from today and shows the one of the date', () => {
    const dates = closedDates(31);

    expect(getWeek(dates, TODAY)).toMatchObject({ previousDate: null, nextDate: '2027-05-13' });
    expect(ends(getWeek(dates, '2027-05-12'))).toEqual([TODAY, '2027-05-12']);
    expect(ends(getWeek(dates, '2027-05-13'))).toEqual(['2027-05-13', '2027-05-19']);
  });

  it('HORA-15 gives the date that moves to the group before and to the group after', () => {
    expect(getWeek(closedDates(31), '2027-05-15')).toMatchObject({
      previousDate: TODAY,
      nextDate: '2027-05-20',
    });
  });

  it('HORA-15 ends the last group at the limit, with no group after it', () => {
    const week = getWeek(closedDates(31), '2027-06-05');

    expect(ends(week)).toEqual(['2027-06-03', '2027-06-05']);
    expect(week).toMatchObject({ previousDate: '2027-05-27', nextDate: null });
  });

  it('HORA-53 takes a date before today as today, and one after the limit as the limit', () => {
    const dates = closedDates(31);

    expect(ends(getWeek(dates, '2027-01-01'))).toEqual([TODAY, '2027-05-12']);
    expect(ends(getWeek(dates, '2028-01-01'))).toEqual(['2027-06-03', '2027-06-05']);
  });
});
