/** The schedule routes of the fake api, as in `agenda-e-capacidade/design.md`. */
import type { Answer } from './fake-api';

export interface FakeWindow {
  weekday: number;
  startsAt: string;
  endsAt: string;
  capacity: number;
}

export interface FakeSchedule {
  today: string;
  minLeadHours: number;
  windows: FakeWindow[];
  /** What a save answers as the dates that did not change, which needs reservations. */
  unchangedDates: string[];
}

export const windowOn = (
  weekdays: number[],
  startsAt: string,
  endsAt: string,
  capacity: number,
): FakeWindow[] => weekdays.map((weekday) => ({ weekday, startsAt, endsAt, capacity }));

const TUESDAY_TO_SUNDAY = [2, 3, 4, 5, 6, 0];
const TUESDAY_TO_SATURDAY = [2, 3, 4, 5, 6];

/** The week of the design. The shop is closed on mondays. */
export const createSchedule = (): FakeSchedule => ({
  today: '2026-12-26',
  minLeadHours: 2,
  unchangedDates: [],
  windows: [
    ...windowOn(TUESDAY_TO_SUNDAY, '08:00', '10:00', 6),
    ...windowOn(TUESDAY_TO_SUNDAY, '10:00', '12:00', 10),
    ...windowOn(TUESDAY_TO_SATURDAY, '14:00', '16:00', 8),
    ...windowOn(TUESDAY_TO_SATURDAY, '16:00', '18:00', 4),
  ],
});

export function followSchedule(schedule: FakeSchedule, route: string, body: string): Answer {
  if (route === 'GET /api/v1/store/schedule') return { status: 200, body: readWeek(schedule) };
  if (route === 'PUT /api/v1/store/schedule') return saveWeek(schedule, body);
  return { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };
}

const readWeek = ({ today, minLeadHours, windows }: FakeSchedule) => ({
  today,
  minLeadHours,
  windows,
});

/** Refuses the whole week, or keeps the whole week. */
function saveWeek(schedule: FakeSchedule, body: string): Answer {
  const week = JSON.parse(body) as Pick<FakeSchedule, 'minLeadHours' | 'windows'>;
  const fields = [...checkCapacities(week.windows), ...findOverlap(week.windows)];
  if (fields.length) return { status: 422, body: { code: 'VALIDATION_FAILED', fields } };

  schedule.minLeadHours = week.minLeadHours;
  schedule.windows = week.windows;
  const saved = { ...readWeek(schedule), unchangedDates: schedule.unchangedDates };
  return { status: 200, body: saved };
}

const checkCapacities = (windows: FakeWindow[]) =>
  windows.flatMap(({ capacity }, index) =>
    Number.isInteger(capacity) && capacity >= 1 && capacity <= 99
      ? []
      : [{ path: `windows.${index}.capacity`, code: 'OUT_OF_RANGE' }],
  );

/** The first two times of the same day that cross, at their positions. */
function findOverlap(windows: FakeWindow[]) {
  for (const [first, a] of windows.entries()) {
    const second = windows.findIndex(
      (b, index) =>
        index > first && a.weekday === b.weekday && a.startsAt < b.endsAt && b.startsAt < a.endsAt,
    );
    if (second === -1) continue;
    return [first, second].map((index) => ({ path: `windows.${index}`, code: 'WINDOWS_OVERLAP' }));
  }
  return [];
}
