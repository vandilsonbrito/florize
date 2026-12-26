import { useEffect, useState } from 'react';
import type { AvailableDay } from './to-picker-days';

// More than the api takes to give up on a database that does not answer.
const TIMEOUT_MS = 15_000;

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

async function fetchAvailability(url: string, signal: AbortSignal): Promise<Availability> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`The api answered ${response.status} for the availability`);
  return (await response.json()) as Availability;
}

/** `date` asks for the group that has it. Without it, comes the one of the first possible time. */
export function useAvailability(slug: string, quantity: number, date: string | null) {
  const query = `quantity=${quantity}${date ? `&date=${date}` : ''}`;
  const url = `/api/v1/stores/${slug}/availability?${query}`;
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{ ask: string; data: Availability | null }>();
  const ask = `${attempt} ${url}`;

  useEffect(() => {
    const question = new AbortController();
    const signal = AbortSignal.any([question.signal, AbortSignal.timeout(TIMEOUT_MS)]);
    // Once the screen asks another thing, this answer does not count.
    fetchAvailability(url, signal).then(
      (data) => !question.signal.aborted && setAnswer({ ask, data }),
      () => !question.signal.aborted && setAnswer({ ask, data: null }),
    );
    return () => question.abort();
  }, [url, ask]);

  const isLoading = answer?.ask !== ask;
  return {
    // While another week comes, the one on the screen stays, with what has the focus.
    data: answer?.data ?? null,
    hasFailed: !isLoading && answer.data === null,
    retry: () => setAttempt((count) => count + 1),
  };
}
