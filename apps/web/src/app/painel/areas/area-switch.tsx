'use client';

import { useRef, useState } from 'react';
import { Switch } from '../../../components/switch/switch';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { AREAS_PATH, type Area } from './areas';

interface AreaSwitchProps {
  area: Area;
  /** Called with each new change, so that the message of the last one leaves. */
  onChangeStart(): void;
  onRefusal(failure: ApiFailure): void;
}

/** Shows the new position at once, and goes back when the api does not save it. */
export function AreaSwitch({ area, onChangeStart, onRefusal }: AreaSwitchProps) {
  const [isOn, setIsOn] = useState(area.isActive);
  // One change at a time: two on the way could arrive in the other order.
  const isSending = useRef(false);

  async function change(isActive: boolean): Promise<void> {
    if (isSending.current) return;
    isSending.current = true;
    onChangeStart();
    setIsOn(isActive);
    const failure = await sendToApi('PUT', `${AREAS_PATH}/${area.id}/active`, { isActive });
    isSending.current = false;
    if (!failure) return;
    setIsOn(!isActive);
    onRefusal(failure);
  }

  return (
    <Switch
      label={`Entrega em ${area.name}`}
      checked={isOn}
      onChange={(isActive) => void change(isActive)}
    />
  );
}
