/** A time of the standard week. `startsAt` and `endsAt` are "HH:MM", in the time of the store. */
export interface WeekWindow {
  /** From 0, Sunday, to 6. */
  weekday: number;
  startsAt: string;
  endsAt: string;
  capacity: number;
}

// 24 times in each of the 7 weekdays, the most that the api accepts.
export const MAX_WINDOWS = 168;

/** "HH:MM" sorts as text. An end at midnight is before every start, so it is refused too. */
export const endsAfterStart = ({ startsAt, endsAt }: { startsAt: string; endsAt: string }) =>
  endsAt > startsAt;

export interface WeekChanges {
  /** The times that left the week. */
  removed: WeekWindow[];
  /** The times that are new or have other places. Another start, end or weekday is a new time. */
  changed: WeekWindow[];
}

export function diffWeek(before: WeekWindow[], after: WeekWindow[]): WeekChanges {
  const places = new Map(before.map((window) => [timeOf(window), window.capacity]));
  const kept = new Set(after.map(timeOf));
  return {
    removed: before.filter((window) => !kept.has(timeOf(window))),
    changed: after.filter((window) => places.get(timeOf(window)) !== window.capacity),
  };
}

const timeOf = ({ weekday, startsAt, endsAt }: WeekWindow) => `${weekday} ${startsAt} ${endsAt}`;

/** The positions of the first two times of a weekday that cross. Times that touch do not. */
export function findOverlap(windows: WeekWindow[]): [number, number] | null {
  for (const [first, window] of windows.entries()) {
    const second = windows.findIndex((other, index) => index > first && overlap(window, other));
    if (second !== -1) return [first, second];
  }
  return null;
}

function overlap(a: WeekWindow, b: WeekWindow): boolean {
  return a.weekday === b.weekday && a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}
