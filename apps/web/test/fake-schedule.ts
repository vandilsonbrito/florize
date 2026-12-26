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
  /** The dates and times that have a record of their own, by `getRecordKey`. */
  records: Record<string, FakeRecord>;
  /** The reason of each closed date. */
  closures: Record<string, string | null>;
}

export interface FakeRecord {
  capacity: number;
  reserved: number;
  isBlocked: boolean;
}

export const getWindowId = (date: string, startsAt: string): string =>
  `window-${new Date(`${date}T00:00:00Z`).getUTCDay()}-${startsAt.replace(':', '')}`;

export const getRecordKey = (date: string, startsAt: string): string =>
  `${date} ${getWindowId(date, startsAt)}`;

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
  records: {},
  closures: {},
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
  if (route.startsWith('GET /api/v1/store/schedule/blocks')) {
    return listPage(route, listBlocks(schedule));
  }
  if (route.startsWith('GET /api/v1/store/schedule/closures')) {
    return listPage(route, listClosures(schedule));
  }
  const closure = /^(PUT|DELETE) \/api\/v1\/store\/schedule\/closures\/([^/]+)$/.exec(route);
  if (closure) return changeClosure(schedule, closure[1]!, closure[2]!, body);
  const [, method, date, id, isBlock] =
    /^(\w+) \/api\/v1\/store\/schedule\/days\/([^/]+)(?:\/windows\/([^/]+?)(\/block)?)?$/.exec(
      route,
    ) ?? [];
  if (date === undefined) return NOT_FOUND;
  if (!isDate(date)) return refuse('date', 'INVALID_DATE');
  if (id === undefined) return { status: 200, body: readDay(schedule, date) };
  return changeWindow(schedule, { method: method!, date, id, isBlock: Boolean(isBlock), body });
}

const NOT_FOUND = { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };

const refuse = (path: string, code: string): Answer => ({
  status: 422,
  body: { code: 'VALIDATION_FAILED', fields: [{ path, code }] },
});

const isDate = (text: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  !Number.isNaN(Date.parse(text)) &&
  new Date(text).toISOString().startsWith(text);

function readDay(schedule: FakeSchedule, date: string) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const windows = schedule.windows
    .filter((window) => window.weekday === weekday)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map(({ startsAt, endsAt, capacity }) => {
      const record = schedule.records[getRecordKey(date, startsAt)];
      const id = getWindowId(date, startsAt);
      const times = { id, startsAt, endsAt };
      const values = record ?? { capacity, reserved: 0, isBlocked: false };
      return { ...times, ...values, followsWeek: !record };
    });
  const closure = date in schedule.closures ? { reason: schedule.closures[date]! } : null;
  return { date, isPast: date < schedule.today, closure, windows };
}

function listPage(route: string, items: unknown[]): Answer {
  const query = new URL(route.split(' ')[1]!, 'http://localhost').searchParams;
  const page = Number(query.get('page') ?? 1);
  const pageSize = Math.min(Number(query.get('pageSize') ?? 20), 100);
  const sliced = items.slice((page - 1) * pageSize, page * pageSize);
  return { status: 200, body: { items: sliced, page, pageSize, totalItems: items.length } };
}

/** From today on, in order of date and start. */
function listBlocks(schedule: FakeSchedule) {
  return Object.entries(schedule.records)
    .filter(([, record]) => record.isBlocked)
    .flatMap(([key, { reserved }]) => {
      const [date, windowId] = key.split(' ') as [string, string];
      const window = readDay(schedule, date).windows.find(({ id }) => id === windowId);
      if (date < schedule.today || !window) return [];
      const { startsAt, endsAt } = window;
      return [{ date, windowId, startsAt, endsAt, reserved }];
    })
    .sort((a, b) => `${a.date} ${a.startsAt}`.localeCompare(`${b.date} ${b.startsAt}`));
}

const listClosures = ({ today, closures }: FakeSchedule) =>
  Object.keys(closures)
    .filter((date) => date >= today)
    .sort()
    .map((date) => ({ date, reason: closures[date]! }));

function changeClosure(schedule: FakeSchedule, method: string, date: string, body: string): Answer {
  if (!isDate(date)) return refuse('date', 'INVALID_DATE');
  if (date < schedule.today) return refuse('date', 'PAST_DATE');
  if (method === 'DELETE') {
    delete schedule.closures[date];
    return { status: 204 };
  }

  const { reason, expectedReservedUnits } = JSON.parse(body) as {
    reason: string | null;
    expectedReservedUnits: number;
  };
  if (reason !== null && [...reason].length > 100) return refuse('reason', 'TOO_LONG');
  const reservedUnits = readDay(schedule, date).windows.reduce(
    (total, window) => total + window.reserved,
    0,
  );
  if (reservedUnits !== expectedReservedUnits) {
    const details = { reservedUnits };
    return { status: 409, body: { code: 'RESERVED_CHANGED', details } };
  }
  schedule.closures[date] = reason;
  return { status: 204 };
}

interface Change {
  method: string;
  date: string;
  id: string;
  isBlock: boolean;
  body: string;
}

function changeWindow(schedule: FakeSchedule, change: Change): Answer {
  const { method, date, id, isBlock, body } = change;
  if (date < schedule.today) return refuse('date', 'PAST_DATE');
  const window = readDay(schedule, date).windows.find((item) => item.id === id);
  if (!window) return NOT_FOUND;
  const { capacity, reserved, isBlocked, followsWeek } = window;
  const record = { capacity, reserved, isBlocked };

  if (isBlock) {
    // Freeing a time without a record creates none.
    if (method === 'PUT' || !followsWeek) record.isBlocked = method === 'PUT';
    else return { status: 200, body: readDay(schedule, date) };
  } else {
    const wanted = (JSON.parse(body) as { capacity: number }).capacity;
    if (!Number.isInteger(wanted) || wanted < 1 || wanted > 99) {
      return refuse('capacity', 'INVALID_CAPACITY');
    }
    if (wanted < reserved) {
      const details = { reservedUnits: reserved };
      return { status: 409, body: { code: 'CAPACITY_BELOW_RESERVED', details } };
    }
    record.capacity = wanted;
  }
  schedule.records[`${date} ${id}`] = record;
  return { status: 200, body: readDay(schedule, date) };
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
      : [{ path: `windows.${index}.capacity`, code: 'INVALID_CAPACITY' }],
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
