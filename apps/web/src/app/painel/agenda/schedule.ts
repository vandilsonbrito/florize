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
