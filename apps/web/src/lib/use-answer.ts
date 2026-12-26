import { useEffect, useState } from 'react';

// More than the api takes to give up on a database that does not answer.
const TIMEOUT_MS = 15_000;

async function fetchAnswer<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`The api answered ${response.status}`);
  return (await response.json()) as T;
}

/** What the api answers to `url`, asked again each time it changes. `null` asks nothing. */
export function useAnswer<T>(url: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{ ask: string; data: T | null }>();
  const ask = `${attempt} ${url}`;

  useEffect(() => {
    if (!url) return;
    const question = new AbortController();
    const signal = AbortSignal.any([question.signal, AbortSignal.timeout(TIMEOUT_MS)]);
    // Once the screen asks another thing, this answer does not count.
    fetchAnswer<T>(url, signal).then(
      (data) => !question.signal.aborted && setAnswer({ ask, data }),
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
    hasFailed: isCurrent && answer.data === null,
    retry: () => setAttempt((count) => count + 1),
  };
}
