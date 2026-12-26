import { describe, expect, it } from 'vitest';
import { formatTime } from '../../../lib/date-texts';
import { toRows, toWindows, WEEKDAYS, type WeekWindow } from './week-rows';

const window = (
  weekday: number,
  startsAt: string,
  endsAt: string,
  capacity: number,
): WeekWindow => ({ weekday, startsAt, endsAt, capacity });

describe('the rows of the week', () => {
  it('AGEN-03 has one row for each time, in order of start', () => {
    const rows = toRows([
      window(6, '14:00', '16:00', 8),
      window(2, '08:00', '10:00', 6),
      window(6, '08:00', '10:00', 4),
      window(2, '08:00', '09:00', 3),
    ]);

    expect(rows.map(({ label }) => label)).toEqual(['8h às 9h', '8h às 10h', '14h às 16h']);
  });

  it('AGEN-03 goes from monday to sunday, and a day without the time is closed', () => {
    const [row] = toRows([window(0, '08:00', '10:00', 10), window(2, '08:00', '10:00', 6)]);

    expect(WEEKDAYS.map(({ label }) => label)).toEqual([
      'seg.',
      'ter.',
      'qua.',
      'qui.',
      'sex.',
      'sáb.',
      'dom.',
    ]);
    expect(WEEKDAYS.map(({ id }) => row!.cells[id])).toEqual([
      null,
      { capacity: '6' },
      null,
      null,
      null,
      null,
      { capacity: '10' },
    ]);
  });

  it('AGEN-05 gives back the same list that came', () => {
    const windows = [
      window(1, '08:00', '10:00', 6),
      window(0, '08:00', '10:00', 10),
      window(6, '14:00', '16:00', 99),
    ];

    expect(toWindows(toRows(windows))).toEqual(windows);
  });

  it('AGEN-07 sends nothing for a closed day', () => {
    const rows = toRows([window(2, '08:00', '10:00', 6), window(3, '08:00', '10:00', 6)]);
    rows[0]!.cells['3'] = null;

    expect(toWindows(rows)).toEqual([window(2, '08:00', '10:00', 6)]);
  });

  it.each([
    ['08:00', '8h'],
    ['08:30', '8h30'],
    ['10:05', '10h05'],
    ['23:59', '23h59'],
    ['00:00', '0h'],
  ])('AGEN-60 shows the time of the store %s as %s', (time, text) => {
    expect(formatTime(time)).toBe(text);
  });
});
