const MAX_MINUTES = 15;
// Below this, the provider does not take the page.
const MIN_MINUTES = 10;
// The page ends before the reservation, so that who pays at the last moment keeps the time.
const MARGIN_MINUTES = 5;

/** How long a page of payment made now may last, or `null` when it is too late for one. */
export function paymentMinutes(reservationEndsAt: Date, now: Date): number | null {
  const left = Math.floor((reservationEndsAt.getTime() - now.getTime()) / 60_000);
  const minutes = Math.min(MAX_MINUTES, left - MARGIN_MINUTES);
  return minutes < MIN_MINUTES ? null : minutes;
}
