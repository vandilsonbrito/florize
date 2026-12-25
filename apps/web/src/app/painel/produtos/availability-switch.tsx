'use client';

import { Switch } from '../../../components/switch/switch';
import { useAvailability } from './availability';
import type { ProductItem } from './products';

export function AvailabilitySwitch(product: Pick<ProductItem, 'id' | 'name' | 'isAvailable'>) {
  const { isOn, change } = useAvailability();

  return (
    <Switch
      label={`${product.name} à venda`}
      checked={isOn(product)}
      onChange={(isAvailable) => change(product, isAvailable)}
    />
  );
}
