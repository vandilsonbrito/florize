import type { Day } from '../agenda/schedule';

/** What can still be bought: none in a date that passed or is closed, or in a blocked time. */
export function countFreeVacancies({ isPast, closure, windows }: Day): number {
  if (isPast || closure) return 0;
  return windows
    .filter(({ isBlocked }) => !isBlocked)
    .reduce((total, { capacity, reserved }) => total + Math.max(0, capacity - reserved), 0);
}
