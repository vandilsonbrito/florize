'use client';

import { useRef, useState } from 'react';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';

interface SavedSwitchOptions {
  isInitiallyOn: boolean;
  path: string;
  toBody(isOn: boolean): object;
  /** Called with each new change, so that the message of the last one leaves. */
  onChangeStart(): void;
  onSaved(): void;
  onRefusal(failure: ApiFailure, wasTurningOn: boolean): void;
}

/** Shows the new position at once, and goes back when the api does not save it. */
export function useSavedSwitch(options: SavedSwitchOptions) {
  const { isInitiallyOn, path, toBody, onChangeStart, onSaved, onRefusal } = options;
  const [isOn, setIsOn] = useState(isInitiallyOn);
  // One change at a time: two on the way could arrive in the other order.
  const isSending = useRef(false);

  async function change(next: boolean): Promise<void> {
    if (isSending.current) return;
    isSending.current = true;
    onChangeStart();
    setIsOn(next);
    const failure = await sendToApi('PUT', path, toBody(next));
    isSending.current = false;
    if (!failure) return onSaved();
    setIsOn(!next);
    onRefusal(failure, next);
  }

  return { isOn, change: (next: boolean) => void change(next) };
}
