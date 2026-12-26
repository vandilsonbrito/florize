'use client';

import { useEffect, useState } from 'react';
import { sendToApi } from '../../../lib/api-client';

/** The pickup of the store, as the api gives it. */
export interface Pickup {
  isEnabled: boolean;
  /** The one saved in the settings. */
  address: string | null;
}

export const PICKUP_PATH = '/api/v1/store/pickup';

export function usePickup() {
  const [pickup, setPickup] = useState<Pickup>();
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isStale = false;
    void sendToApi('GET', PICKUP_PATH, undefined, (body) => {
      if (!isStale) setPickup(body as Pickup);
    }).then((failure) => {
      if (!isStale) setHasFailed(Boolean(failure));
    });
    return () => {
      isStale = true;
    };
  }, [attempt]);

  return {
    pickup,
    hasFailed,
    reload: () => {
      setHasFailed(false);
      setAttempt((count) => count + 1);
    },
  };
}
