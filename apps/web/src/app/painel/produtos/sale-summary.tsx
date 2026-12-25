'use client';

import { useAvailability } from './availability';
import { describeSummary } from './describe-products';
import type { ProductItem, ProductSummary } from './products';

/** The counts of the store, with the changes that the list does not have yet. */
export function SaleSummary({ summary, items }: { summary: ProductSummary; items: ProductItem[] }) {
  const { isOn } = useAvailability();
  const onSale = items.reduce(
    (count, item) => count + Number(isOn(item)) - Number(item.isAvailable),
    summary.onSale,
  );

  return describeSummary({ total: summary.total, onSale });
}
