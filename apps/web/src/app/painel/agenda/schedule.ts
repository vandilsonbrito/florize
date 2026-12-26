import type { WeekWindow } from './week-rows';

/** What `GET /store/schedule` answers. */
export interface Week {
  /** In the time zone of the store, as in "2026-12-26". */
  today: string;
  minLeadHours: number;
  windows: WeekWindow[];
}

/** What `PUT /store/schedule` answers. */
export interface SavedWeek extends Week {
  /** From today on, the dates in which a change does not apply. */
  unchangedDates: string[];
}

export interface DayWindow {
  id: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  reserved: number;
  isBlocked: boolean;
  /** Without a record of its own: a change in the week still applies. */
  followsWeek: boolean;
}

/** What `GET /store/schedule/days/{date}` and the changes of a date answer. */
export interface Day {
  date: string;
  isPast: boolean;
  closure: { reason: string | null } | null;
  windows: DayWindow[];
}

export interface Closure {
  date: string;
  reason: string | null;
}

export interface Block {
  date: string;
  windowId: string;
  startsAt: string;
  endsAt: string;
  reserved: number;
}

export const getDayPath = (date: string): string => `/api/v1/store/schedule/days/${date}`;
