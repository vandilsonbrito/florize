'use client';

import { useEffect, useState } from 'react';
import { sendToApi } from './api-client';

// The most that the api gives in one answer.
const PAGE_SIZE = 100;

/** Every item of a list of the api, read each time it is shown. */
export function useList<Item>(path: string, isShown: boolean) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const [answered, setAnswered] = useState('');
  const ask = `${attempt} ${path}`;

  useEffect(() => {
    if (!isShown) return;
    let isStale = false;
    void readAll<Item>(path).then((all) => {
      if (isStale) return;
      if (all) {
        setItems(all);
        setLoadedAt(Date.now());
      }
      setHasFailed(!all);
      setAnswered(ask);
    });
    return () => {
      isStale = true;
    };
  }, [path, isShown, ask]);

  return {
    items,
    hasFailed,
    /** Also while it asks again for a list that is on the screen. */
    isLoading: answered !== ask,
    /** When the items on the screen came, by the clock of the device. */
    loadedAt,
    reload: () => {
      setHasFailed(false);
      setAttempt((count) => count + 1);
    },
  };
}

/** Page after page until the end, or `null` when one of them does not come. */
async function readAll<Item>(path: string): Promise<Item[] | null> {
  const items: Item[] = [];
  for (let page = 1; ; page += 1) {
    let answer = { items: [] as Item[], totalItems: 0 };
    const failure = await sendToApi(
      'GET',
      `${path}?page=${page}&pageSize=${PAGE_SIZE}`,
      undefined,
      (body) => {
        answer = body as typeof answer;
      },
    );
    if (failure) return null;
    items.push(...answer.items);
    if (!answer.items.length || items.length >= answer.totalItems) return items;
  }
}
