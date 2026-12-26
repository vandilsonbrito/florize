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
  windows: [
    ...windowOn(TUESDAY_TO_SUNDAY, '08:00', '10:00', 6),
    ...windowOn(TUESDAY_TO_SUNDAY, '10:00', '12:00', 10),
    ...windowOn(TUESDAY_TO_SATURDAY, '14:00', '16:00', 8),
    ...windowOn(TUESDAY_TO_SATURDAY, '16:00', '18:00', 4),
  ],
});

export function followSchedule(schedule: FakeSchedule, route: string): Answer {
  if (route === 'GET /api/v1/store/schedule') return { status: 200, body: schedule };
  return { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };
}
