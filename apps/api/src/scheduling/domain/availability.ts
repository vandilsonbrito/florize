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
