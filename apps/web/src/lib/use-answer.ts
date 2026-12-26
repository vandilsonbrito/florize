import { useEffect, useState } from 'react';

// More than the api takes to give up on a database that does not answer.
const TIMEOUT_MS = 15_000;

/** `null` is a 404, as of a store that is not published any more. */
async function fetchAnswer<T>(url: string, signal: AbortSignal): Promise<{ data: T } | null> {
  const response = await fetch(url, { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The api answered ${response.status}`);
  return { data: (await response.json()) as T };
}

/** What the api answers to `url`, asked again each time it changes. `null` asks nothing. */
export function useAnswer<T>(url: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{ ask: string; data: T | null; isGone?: boolean }>();
  const ask = `${attempt} ${url}`;

  useEffect(() => {
    if (!url) return;
    const question = new AbortController();
    const signal = AbortSignal.any([question.signal, AbortSignal.timeout(TIMEOUT_MS)]);
    // Once the screen asks another thing, this answer does not count.
    fetchAnswer<T>(url, signal).then(
      (found) =>
        !question.signal.aborted &&
        setAnswer({ ask, data: found?.data ?? null, isGone: found === null }),
      () => !question.signal.aborted && setAnswer({ ask, data: null }),
    );
    return () => question.abort();
  }, [url, ask]);

  const isCurrent = url !== null && answer?.ask === ask;
  return {
    /** The last that came, even if it is of a URL before. */
    latest: answer?.data ?? null,
    /** Only the one of this URL. */
    data: isCurrent ? answer.data : null,
    hasFailed: isCurrent && answer.data === null && !answer.isGone,
    isGone: isCurrent && answer.isGone === true,
    retry: () => setAttempt((count) => count + 1),
  };
}
