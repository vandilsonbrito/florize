import { useAnswer } from '../../../../lib/use-answer';
import type { AvailableDay } from './to-picker-days';

/** What `GET /stores/{slug}/availability` answers. */
export interface Availability {
  today: string;
  /** A group of up to 7 days, counted from today. */
  days: AvailableDay[];
  /** The `date` to ask for the group before and after, `null` at the ends. */
  previousDate: string | null;
  nextDate: string | null;
  /** Among every date of the store, not only the ones of the group. */
  firstAvailable: { date: string; windowId: string; startsAt: string; endsAt: string } | null;
}

/**
 * `date` asks for the group that has it. Without it, comes the one of the first possible time.
 * With `after`, the first possible time is the first one later than it.
 */
export function useAvailability(
  slug: string,
  quantity: number,
  date: string | null,
  after: string | null,
) {
  const query = [`quantity=${quantity}`, date && `date=${date}`, after && `after=${after}`]
    .filter(Boolean)
    .join('&');
  const answer = useAnswer<Availability>(`/api/v1/stores/${slug}/availability?${query}`);

  return {
    // While another week comes, the one on the screen stays, with what has the focus.
    data: answer.latest,
    hasFailed: answer.hasFailed,
    isGone: answer.isGone,
    retry: answer.retry,
  };
}
