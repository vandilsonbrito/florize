'use client';

import { useEffect, useState } from 'react';
import { sendToApi } from '../../../lib/api-client';
import { getDayPath, type Day } from './schedule';

/** Reads a date each time it is shown, because a save of the week may have changed it. */
export function useDay(date: string, isShown: boolean) {
  const [loaded, setLoaded] = useState<Day | null>(null);
  const [failedDate, setFailedDate] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isShown) return;
    let isStale = false;
    const keep = (body: unknown) => {
      if (!isStale) setLoaded(body as Day);
    };
    void sendToApi('GET', getDayPath(date), undefined, keep).then((failure) => {
      if (!isStale) setFailedDate(failure ? date : null);
    });
    return () => {
      isStale = true;
    };
  }, [date, isShown, attempt]);

  const day = loaded?.date === date ? loaded : null;

  return {
    day,
    hasFailed: !day && failedDate === date,
    /** For the answer of a change, which may arrive after the person went to another date. */
    replace: (changed: Day) =>
      setLoaded((current) => (current?.date === changed.date ? changed : current)),
    reload: () => {
      setFailedDate(null);
      setAttempt((count) => count + 1);
    },
  };
}
