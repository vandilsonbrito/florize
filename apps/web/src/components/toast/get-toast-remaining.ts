/** What is left of a toast that was on the screen, with the count running, since `resumedAt`. */
export function getToastRemaining(remaining: number, resumedAt: number, now: number): number {
  return Math.max(0, remaining - (now - resumedAt));
}
