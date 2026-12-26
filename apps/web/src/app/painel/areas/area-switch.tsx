'use client';

import { Switch } from '../../../components/switch/switch';
import type { ApiFailure } from '../../../lib/api-client';
import { AREAS_PATH, type Area } from './areas';
import { useSavedSwitch } from './use-saved-switch';

interface AreaSwitchProps {
  area: Area;
  onChangeStart(): void;
  onSaved(): void;
  onRefusal(failure: ApiFailure): void;
}

export function AreaSwitch({ area, onChangeStart, onSaved, onRefusal }: AreaSwitchProps) {
  const { isOn, change } = useSavedSwitch({
    isInitiallyOn: area.isActive,
    path: `${AREAS_PATH}/${area.id}/active`,
    toBody: (isActive) => ({ isActive }),
    onChangeStart,
    onSaved,
    onRefusal,
  });

  return <Switch label={`Entrega em ${area.name}`} checked={isOn} onChange={change} />;
}
