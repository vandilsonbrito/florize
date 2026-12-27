const DAYS_SHOWN = 7;

/** A time as the public sees it in a date. */
export interface AvailableWindow {
  /** The id of the time of the week, which the reservation asks for. */
  id: string;
  startsAt: string;
  endsAt: string;
  vacancies: number;
  isPastLeadTime: boolean;
}

/** A date with no time to show is closed. It never says why. */
export interface AvailableDate {
  /** As "2027-05-06", in the calendar of the store. */
  date: string;
  isClosed: boolean;
  windows: AvailableWindow[];
}

export interface FirstAvailable {
  date: string;
  windowId: string;
  startsAt: string;
  endsAt: string;
}

export interface WeekOfDates {
  days: AvailableDate[];
  /** What to ask for to move to the group of days before or after. Null at the ends. */
  previousDate: string | null;
  nextDate: string | null;
}

/**
 * The first time, in the order of the dates, that is in time and has room for the order. With
 * `after`, a date and a time as "2027-05-07T10:00", only what starts later counts.
 */
export function findFirst(
  dates: AvailableDate[],
  quantity: number,
  after = '',
): FirstAvailable | null {
  for (const { date, windows } of dates) {
    const found = windows.find(
      (time) =>
        !time.isPastLeadTime && time.vacancies >= quantity && `${date}T${time.startsAt}` > after,
    );
    if (!found) continue;
    const { id: windowId, startsAt, endsAt } = found;
    return { date, windowId, startsAt, endsAt };
  }
  return null;
}

/**
 * The group of 7 dates that has the date asked for, counted from the first one, which is today.
 * The dates are consecutive. A date before them or after them is taken as the nearest end.
 */
export function getWeek(dates: AvailableDate[], date: string): WeekOfDates {
  const found = dates.findIndex((day) => day.date >= date);
  const position = found === -1 ? dates.length - 1 : found;
  const start = position - (position % DAYS_SHOWN);
  return {
    days: dates.slice(start, start + DAYS_SHOWN),
    previousDate: dates[start - DAYS_SHOWN]?.date ?? null,
    nextDate: dates[start + DAYS_SHOWN]?.date ?? null,
  };
}
