export interface PublicationFacts {
  phone: string | null;
  pickupAddress: string | null;
  isPickupEnabled: boolean;
  hasActiveDeliveryArea: boolean;
}

export type PublicationGap = 'phone' | 'pickupAddress' | 'deliveryMethod';

/** RN-23, in one place: what a store still needs to be published. */
export function findPublicationGaps(store: PublicationFacts): PublicationGap[] {
  const gaps: PublicationGap[] = [];
  if (!store.phone) gaps.push('phone');
  if (store.isPickupEnabled && !store.pickupAddress) gaps.push('pickupAddress');
  if (!store.isPickupEnabled && !store.hasActiveDeliveryArea) gaps.push('deliveryMethod');
  return gaps;
}
