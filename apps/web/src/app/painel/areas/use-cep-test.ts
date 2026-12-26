'use client';

import { useEffect, useState } from 'react';
import { sendToApi } from '../../../lib/api-client';
import { AREAS_PATH } from './areas';

/** What the lookup of a CEP answers. */
export interface DeliveryAnswer {
  isServed: boolean;
  areaName?: string;
  feeCents?: number;
  isPickupOffered: boolean;
}

/**
 * Asks whether the CEP typed is served. `revision` grows with each change of an area or of the
 * pickup, and then the same CEP is asked again.
 */
export function useCepTest(revision: number) {
  const [value, setValue] = useState('');
  const [cep, setCep] = useState<string>();
  const [answer, setAnswer] = useState<DeliveryAnswer>();
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!cep) return;
    // An answer that arrives after another question was made is not shown.
    let isStale = false;
    let body: DeliveryAnswer | undefined;
    void sendToApi('GET', `${AREAS_PATH}/lookup?cep=${cep}`, undefined, (received) => {
      body = received as DeliveryAnswer;
    }).then((failure) => {
      if (isStale) return;
      setAnswer(body);
      setHasFailed(Boolean(failure));
    });
    return () => {
      isStale = true;
    };
  }, [cep, revision, attempt]);

  function forgetResult() {
    setAnswer(undefined);
    setHasFailed(false);
  }

  return {
    value,
    answer,
    hasFailed,
    change(digits: string) {
      setValue(digits);
      setCep(undefined);
      forgetResult();
    },
    test: setCep,
    retry() {
      forgetResult();
      setAttempt((count) => count + 1);
    },
  };
}
