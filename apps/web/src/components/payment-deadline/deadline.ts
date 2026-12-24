const SECOND = 1000;
const MINUTE = 60 * SECOND;
const ANNOUNCED_LIMITS = [5 * MINUTE, 1 * MINUTE];

/** What to add to the clock of the device to get the clock of the server. */
export function getClockOffset(serverNow: string, clientNow: number): number {
  return Date.parse(serverNow) - clientNow;
}

export function getRemainingMs(endsAt: string, clientNow: number, offset: number): number {
  return Math.max(0, Date.parse(endsAt) - (clientNow + offset));
}

/** Rounds up, so that 00:00 only appears when the time is over. */
export function formatCountdown(ms: number): string {
  const seconds = Math.ceil(ms / SECOND);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

/** What to say when the time goes past one of the limits, or `null`. */
export function getDeadlineAnnouncement(previousMs: number, currentMs: number): string | null {
  const isPastLimit = ANNOUNCED_LIMITS.some((limit) => previousMs > limit && currentMs <= limit);
  if (!isPastLimit || currentMs === 0) return null;

  // Not the limit itself: a tab that was asleep may be far below it.
  const minutes = Math.ceil(currentMs / MINUTE);
  return minutes === 1 ? 'Falta 1 minuto para pagar.' : `Faltam ${minutes} minutos para pagar.`;
}
