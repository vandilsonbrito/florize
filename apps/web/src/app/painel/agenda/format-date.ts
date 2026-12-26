/** The column of the grid of a date: `0` is sunday. */
export const getWeekday = (date: string): string =>
  String(new Date(`${date}T00:00:00Z`).getUTCDay());

/** Refuses what has the format of a date and does not exist, as "2027-02-30". */
export function isDate(text: string): boolean {
  const time = Date.parse(`${text}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === text;
}
