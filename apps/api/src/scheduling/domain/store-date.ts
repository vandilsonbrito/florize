/** Today where the store is, as "2027-05-06". */
export function getToday(timezone: string, now: Date): string {
  // Canadian English writes a date as year, month and day.
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(now);
}

/** A date of the schedule, as "2027-05-06", that already ended where the store is. */
export const isPastDate = (date: string, timezone: string, now: Date) =>
  date < getToday(timezone, now);

export function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}
